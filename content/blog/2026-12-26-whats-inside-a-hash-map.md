---
title: What's Inside a Hash Map
date: 2026-12-26
tags: [c++, algorithms]
summary: How they handle collisions, and what happens when they fill up
---

## Motivation

If you've done any leetcode, you've probably written this a hundred times:

```cpp
std::unordered_map<int, int> seen;
```

It's O(1) and it turns your quadratic solution into a linear one. At uni we learn a bit more: there's an array, a hash function, and when two keys land in the same place you put them in a linked list.

Then I wrote my own, called [KAIROS](../../research/kairos/), and found out there are a lot more ways to deal with two keys landing in the same place. The part I spent the most time on was what happens when the table gets full.

This post goes through the main designs. You can play with most of the figures, and the keys are small numbers so you can check them in your head.

## The basic idea

An array gives you any element instantly if you know its index. A hash map turns a key into an index.

```cpp
std::size_t index = hash(key) % buckets.size();
```

The problem is that there are far more possible keys than places in the array, so at some point two keys will want the same one. This is called a collision.

It happens sooner than you'd think. With only 23 people in a room, it's more likely than not that two of them share a birthday, even with 365 days to pick from. So every hash map has to deal with collisions.

## Choosing a hash

First, we don't want to cause more collisions than we need to.

For integers, `std::hash` usually does nothing at all: the hash of 42 is 42. That's fine as long as the `%` spreads the keys out, which depends on the keys you have.

::: widget spread

Try the multiples of 8. With 16 buckets, the remainder only looks at the last four bits of the key, and multiples of 8 only have two possible endings. So all twelve keys end up in two buckets.

This can happen with real data too. Pointers, prices in fixed ticks and IDs handed out in blocks often share their low bits. There are two common fixes:

- **Use a prime number of buckets.** The remainder then depends on every bit of the key. libstdc++ and libc++ both do this. The downside is a division on every lookup, which is slow.
- **Mix the bits first**, then use a power of two. The remainder becomes a single bitwise AND, which is fast. Switch the figure to "Mixed first" to see it.

> **Side note:** A predictable hash is also a security problem. In 2011, [researchers showed](https://www.kb.cert.org/vuls/id/903934) that you could tie up a web server by sending it form fields that all landed in the same bucket. Python and Ruby now add a random secret to their string hashes, and Rust does it by default.

## Chaining

This is the one from lectures. Each bucket holds a list, and keys that land together go in the same list.

::: widget chain

There's a lot to like about it:

- You can have more keys than buckets, and it just gets slower gradually.
- Deleting is easy, since you only unlink one entry.
- If each entry has its own allocation, its address never changes, even when the table grows.

The last one is why `std::unordered_map` uses chaining. The standard promises that pointers to your elements survive a rehash, and it has functions for going through a single bucket. [Boost's authors concluded](https://www.boost.org/doc/libs/1_78_0/doc/html/unordered/rationale.html) that this pretty much rules out anything else.

The downside is memory access. Every step along a list is a jump to somewhere else in memory, and if that isn't in cache, the CPU has to wait for it.

## Open addressing

The other option is to have no lists at all. Every key goes in the array itself, and if its slot is taken, you follow some rule to find another one. To look a key up, follow the same rule until you find it or reach an empty slot.

There are three common rules:

::: widget probe

- **Linear probing** tries the next slot, then the next. The keys are next to each other, so one trip to memory brings in several slots at once. The problem is that full slots clump together, and the bigger a clump is, the more likely the next key lands in it.
- **Quadratic probing** takes growing steps: 1, then 2, then 3. That gets out of a clump quickly, but keys that start at the same slot still follow the same path.
- **Double hashing** uses a second hash to choose the size of the step, so even those keys split up. The downside is that every step is a jump to somewhere new in memory.

With all twelve keys in, linear probing looked at 52 slots in total, quadratic at 34 and double hashing at 22. Double hashing looks like the winner, but in practice linear probing is often faster. Looking at eight neighbours in one cache line can cost less than two jumps to memory, and counting slots doesn't show you that.

### How full is too full?

It depends on the **load factor**, which is how much of the table is in use.

::: widget load

Drag it past 80% and see what happens to linear probing. If the load factor is $\alpha$, Knuth's result for a key that isn't there is

$$
\frac{1}{2}\left(1+\frac{1}{(1-\alpha)^2}\right),
$$

which is 2.5 slots at half full, 8.5 at three quarters and 50.5 at 90%. This is why open addressing tables grow well before they're full. Chaining barely changes.

### Deleting

With open addressing you can't just empty the slot, because an empty slot means "stop looking".

::: widget tombstone

If you do, any key further along can't be found, even though it's still in the table.

The usual fix is a **tombstone**, which is a marker for "empty, but keep going". The markers pile up though, so a table with a lot of deletes can be nearly empty and still slow until you rebuild it. The other fix is to shift the later keys back, which avoids markers but does a bit more work on each delete.

## Robin Hood hashing

This is linear probing with one extra rule. When you're looking for a slot and you meet a key that's closer to its home slot than you are to yours, you take its slot and that key has to keep looking.

::: widget robin

The average stays the same, since the same slots are full and the total distance doesn't change. What improves is the worst case. In one simulation with about a million slots at 90% full, the furthest key with plain linear probing was 831 slots from home. With Robin Hood it was 48.

You can also stop searching early. If you reach a key that's closer to home than you would be by now, yours can't be any further along, because it would have taken that slot.

Rust's standard `HashMap` worked this way for years, until version 1.36 switched to Swiss tables (more on those below).

## Cuckoo hashing

Everything so far is fast on average. What if you need the worst case to be fast too?

Use two hash functions, so each key has exactly two places it could be. To look something up you check both, and it can never take longer than that.

Inserting is harder. If the slot is taken, you kick out the key that's there (which is what cuckoos do to other birds' eggs). That key goes to its other place, and might kick out another one.

::: widget cuckoo

Sometimes this goes round in a circle, and you have to pick new hash functions and start again. With two choices and one key per slot, [that becomes unavoidable at about half full](https://arxiv.org/pdf/1006.1231), so you need a lot of empty space. Letting each slot hold a few keys helps a lot.

## Swiss tables

If you want a fast general-purpose map today, it's probably one of these. Google built the design for [Abseil](https://abseil.io/about/design/swisstables). Rust has used it since 1.36, and [Go since 1.24](https://go.dev/blog/swisstable).

It's open addressing, plus a separate array with one byte for each slot. The byte says whether the slot is empty or deleted. If it's full, it holds seven bits of the key's hash.

::: widget swiss

The CPU can compare sixteen of those bytes with one instruction. So instead of going slot by slot, you check a group of sixteen at once and only look at the keys whose byte matches. A wrong key matches about 1 time in 128.

It can also be fuller. Abseil lets a table get to seven eighths full. Plain linear probing would have to look at about 32 slots there to rule a key out, but that's only two groups.

## Perfect hashing

If you know all the keys up front, like the keywords of a language or a fixed list of ticker symbols, you can just keep trying hash functions until one has no collisions at all.

::: widget perfect

How long this takes depends on how much room you have. Fitting eight keys into exactly eight slots works for about 1 seed in 416. With 64 slots, which is $n^2$, most seeds work. The [classic construction](https://www.cs.princeton.edu/courses/archive/fall09/cos521/Handouts/storingasparse.pdf) gets the best of both: hash into $n$ buckets, then give each bucket its own small table with no collisions. Lookups are constant time in the worst case and it only needs linear space.

## What happens when it fills up

All of these get slow or stop working once they're too full, so at some point you have to make a bigger table. Where a key goes depends on the size of the table, so every key has to be placed again.

If you double the size each time, an insert is still O(1) *amortised*, and that's usually where lectures stop. But amortised is only about the total. One unlucky insert still has to move everything.

::: widget pays

The total work is the same in both, but if that one insert was part of cancelling an order, you'd really care which one you got.

To spread it out, keep the old table and the new one side by side and move a little on every operation. Redis [has done this for years](https://www.openmymind.net/Back-To-Basics-Hasthables-Part-2/). It's harder with a Swiss table, because the path a key takes depends on the size of the table. Go gets around that by splitting a big map into many small tables and growing them one at a time.

## Building KAIROS

KAIROS started as the textbook version. Each time, I measured what was slow and changed that. Here are the three layouts:

::: widget storage

1. **A vector of vectors.** With 100,000 string keys, the insert that triggered the last resize took 18.3 ms (median of 12 runs on an M1 Pro, like the next two numbers). In most runs, destroying the old buckets took longer than moving the entries, which I didn't expect.
2. **One big array of entries.** The buckets just hold positions in it, so growing only means rewriting numbers. The same insert took 2.05 ms.
3. **Moving a bit at a time.** Each new key does three small steps of the move, where a step relinks one entry or passes one empty bucket. The resize dropped to 0.18 ms. Now the slowest insert was the one where the big array filled up and got copied.
4. **Blocks of 256.** Instead of one big array, the entries sit in blocks. When they're full you add another block, so nothing gets copied and a pointer to an entry stays valid for as long as the entry does.

::: widget demo name=grow

### Why chaining?

KAIROS still uses chaining, because it makes moving an entry really cheap. You only change three numbers, no matter where the entry is:

```cpp
void migrateStep() {
    Index entry = old_buckets[cursor];
    if (entry == none) {        // an empty bucket
        ++cursor;               // is a step too
        return;
    }

    old_buckets[cursor] = nodes[entry].next;  // unlink
    linkHead(buckets, entry);                 // relink
}
```

Every step is the same small amount of work, and you can prove that three per insert is enough. A table with $m$ buckets grows when it's three quarters full, so there are $m$ buckets to pass and $\frac{3}{4}m$ entries to move. At least $\frac{3}{4}m$ new keys arrive before the next resize, counting the one that started this one, and

$$
3\cdot\tfrac{3}{4}m=\tfrac{9}{4}m\;\geq\;\tfrac{7}{4}m.
$$

So the old table is always gone before the new one fills up, even if every key lands in the same bucket.

### How it compares

::: widget demo name=tail

KAIROS had the shortest worst pause of the four maps in all 16 rounds, at 215 µs against 742 µs for the next best. It also had the *slowest* 99.9th percentile, because many inserts now do a little extra work. Abseil also builds the whole table more than twice as fast.

There are two other downsides:

- **It doesn't mix the hash.** KAIROS uses a power of two with plain `std::hash`, which is the problem from the first figure. If you insert 100,000 multiples of 1,024, they share 256 of its 262,144 buckets, with chains up to 391 long. If your keys look like that, pass in a hash that mixes.
- **The new array of buckets is still allocated and cleared in one go.** That's most of what's left of the pause.

## Which one should you use?

| If you | Use | Because |
| :--- | :--- | :--- |
| just want it fast | a Swiss table | Few cache misses, and it can run nearly full |
| need pointers that stay valid | chaining, like `std::unordered_map` | Entries never move |
| need a hard limit on lookups | cuckoo hashing | Two looks at most |
| know every key in advance | perfect hashing | One look, no collisions |
| can't have one slow insert | something that grows in steps | No single caller pays for the resize |
| know how many keys are coming | any of them, with `reserve` | No resize at all |

If you know how many keys are coming, just use `reserve`. With space reserved up front, the worst pauses of all four maps I measured were within 9 µs of each other.

## Conclusion

Hash maps are O(1), but how fast they are in practice depends on how you use memory, how full the table is and what happens when it grows. None of these designs is the best at everything, so it comes down to what you need.

And for leetcode, `std::unordered_map` is still fine.

## Further reading

- [Swiss Tables design notes](https://abseil.io/about/design/swisstables) (Abseil)
- [Faster Go maps with Swiss Tables](https://go.dev/blog/swisstable) (the Go blog, and very readable)
- [Cuckoo Hashing for Undergraduates](https://www.cs.princeton.edu/courses/archive/fall09/cos521/Handouts/cuckooundergrad.pdf) (Rasmus Pagh)
- [Robin Hood hashing really has constant average search cost and variance in full tables](https://arxiv.org/abs/1605.04031v1) (Poblete and Viola)
- [Growing a hash map without the pause](../../research/kairos/) (my write-up of KAIROS)
