---
title: What's Inside a Hash Map
date: 2026-12-26
tags: [c++, algorithms]
summary: There's a lot hiding behind O(1)
draft: true
---

## Motivation

If you've done any LeetCode, you've written this without thinking about it:

```cpp
std::unordered_map<int, int> seen;
```

It's O(1), it turns your quadratic solution into a linear one, and you move on with your life. At university we go one level deeper: there's an array, a hash function, and when two keys land in the same place you hang a linked list off it. Exam done.

Then I tried to write one. It turns out that "two keys land in the same place" has at least half a dozen different answers, each with its own way of ruining your day. And the part I spent the most time on wasn't collisions at all. It was what happens when the table gets full.

So this is the rundown I'd have wanted before I started [KAIROS](../../research/kairos/), my own hash map. You can play with nearly every figure, and all the keys are small numbers, so you can check them in your head.

## The one idea

An array gives you any element instantly, as long as you know its index. A hash map is a way of turning a key into an index.

```cpp
std::size_t index = hash(key) % buckets.size();
```

That's it. Everything else in this post is damage control, because there are far more possible keys than there are places in the array. Sooner or later, two keys want the same one.

Sooner, usually. With 23 people in a room, it's more likely than not that two share a birthday, and that's with 365 days to pick from. Collisions aren't an edge case. They're the normal state of a hash map.

## The hash matters more than you'd think

Before we deal with collisions, it's worth not causing extra ones.

For whole numbers, `std::hash` usually does nothing at all: the hash of 42 is 42. That sounds lazy, but it's fine as long as the last step spreads the keys out. Whether it does depends on the keys you have.

::: widget spread

Try the multiples of 8. With 16 buckets, the remainder only looks at the last four bits of the key, and multiples of 8 only ever have two different endings. Twelve keys, two buckets, and you've built a pair of linked lists.

This isn't as made up as it looks. Pointers, prices in fixed ticks and IDs handed out in blocks often share their low bits. There are two common ways out:

- **Use a prime number of buckets.** The remainder then depends on every bit of the key. libstdc++ and libc++ both grow this way. The cost is a real division on every lookup.
- **Mix the bits first**, then use a power of two. The remainder becomes a single bitwise AND, and the mixing step does the spreading. Flip the figure to "Mixed first" to see it.

> **Careful:** A predictable hash is also a security problem. In 2011, [researchers showed](https://www.kb.cert.org/vuls/id/903934) that you could tie up a web server by sending it form fields that all landed in the same bucket. That's why Python and Ruby now add a random secret to their string hashes, and why Rust does by default.

## Chaining: let them share

The first answer to a collision is the one from lectures. Each bucket holds a list, and keys that land together go in the same list.

::: widget chain

It's hard to break. You can put more keys in than there are buckets and it just gets gradually slower. Deleting is easy, because you unlink one entry and nothing else notices. And if each entry lives in its own allocation, its address never changes, even when the table grows.

That last one is why `std::unordered_map` is stuck with chaining. The standard promises that pointers to your elements survive a rehash, and it even has functions that let you walk through a single bucket. [Boost's authors concluded](https://www.boost.org/doc/libs/1_78_0/doc/html/unordered/rationale.html) that this pretty much rules out anything else.

The price is memory access. Every step along a list is a pointer to somewhere else in memory, and if that somewhere isn't in cache, your CPU sits there doing nothing for what is, to a CPU, a very long time.

## Open addressing: find somewhere else

The other answer is to have no lists at all. Every key goes in the array itself, and if its slot is taken, you follow a rule to find another one. To look a key up, follow the same rule until you find it or reach an empty slot.

The rule is the interesting part.

::: widget probe

- **Linear probing** tries the next slot, then the next. The keys sit side by side, so one trip to memory brings in several slots at once. The trouble is that full slots clump together, and the bigger a clump gets, the more likely the next key is to land in it and make it bigger still.
- **Quadratic probing** takes growing steps: 1, then 2, then 3. That jumps out of a clump quickly, but keys that start at the same slot still follow each other around.
- **Double hashing** uses a second hash to choose the size of the step, so even those keys split up. The cost is that every step is a jump to somewhere new in memory.

With all twelve keys in, linear probing looked at 52 slots in total, quadratic at 34 and double hashing at 22. So double hashing wins?

On paper. In practice linear probing is often the faster one, because looking at eight neighbours in one cache line can cost less than two jumps to memory. This is where counting operations starts to mislead you.

### How full is too full?

What matters most is the **load factor**: how much of the table is in use.

::: widget load

Drag it past 80% and watch linear probing. If the load factor is $\alpha$, Knuth's result for a key that isn't there is

$$
\frac{1}{2}\left(1+\frac{1}{(1-\alpha)^2}\right),
$$

which is 2.5 slots at half full, 8.5 at three quarters and 50.5 at 90%. That square is why open addressing tables grow well before they're full. Chaining hardly reacts.

### Deleting is the annoying part

In a chain you unlink the entry. Here you can't just empty the slot, because an empty slot means "stop looking".

::: widget tombstone

Leave a hole, and keys further along vanish while still sitting in the table. It's a lovely bug to find at 2am.

The usual fix is a **tombstone**: a marker for "empty, but keep going". It works, but the markers pile up. A table that sees a lot of deletes can be nearly empty and still slow, until you rebuild it. Shifting the later keys back avoids the markers, and does a bit more work on each delete instead.

## Robin Hood: take from the rich

This one is my favourite, mostly for the name.

It's linear probing with one extra rule. When you're looking for a slot and you meet a key that's closer to home than you are, you take its slot, and that key has to keep looking.

::: widget robin

The average doesn't move. The same slots are full, so the same total distance gets shared out differently. What changes is the worst case. In one simulation with about a million slots at 90% full, the unluckiest key under plain linear probing ended up 831 slots from home. With Robin Hood it was 48.

You also get a way to give up early. If you're looking for a key and reach one that's closer to home than you'd be by now, yours can't be any further along, because it would have taken that slot.

Rust's standard `HashMap` worked this way for years, until 1.36 replaced it with something we'll get to in a moment.

## Cuckoo hashing: two places, no more

Everything so far is fast on average. What if you need the worst case to be fast too?

Give each key exactly two places it could be, using two hash functions. To look something up, check both. That's the whole lookup, and it can never take longer.

The work moves to inserting. If your slot is taken, you throw out whoever is there, like the bird. They go to their other place, and maybe throw somebody else out.

::: widget cuckoo

Sometimes the evictions go round in a circle, and you have to pick new hash functions and start again. With two choices and one key per slot, [that becomes unavoidable at about half full](https://arxiv.org/pdf/1006.1231), so you pay for that guarantee in empty space. Letting each slot hold a few keys raises the limit a lot.

## Swiss tables: ask sixteen slots at once

If you're reaching for a fast general-purpose map today, it's probably one of these. Google built the design for [Abseil](https://abseil.io/about/design/swisstables). Rust has used it since 1.36, and [Go since 1.24](https://go.dev/blog/swisstable).

It's open addressing, with one byte of notes per slot kept in a separate array. The byte says whether the slot is empty or deleted. If it's full, it holds seven bits of the key's hash.

::: widget swiss

The CPU can compare sixteen of those bytes with one instruction. So instead of walking from slot to slot, you ask a whole group "does anyone here look like my key?", and only check the ones that say yes. A wrong key looks right about 1 time in 128.

This is also why it can afford to be fuller. Abseil lets a table get to seven eighths full. At that point plain linear probing would look at about 32 slots to rule a key out, but 32 slots is only two groups.

## When the keys never change

Every design so far is for keys you haven't seen yet. If you know all of them up front, like the keywords of a language or a fixed list of ticker symbols, you can do something that feels like cheating: keep trying hash functions until one has no collisions at all.

::: widget perfect

That's called **perfect hashing**, and it's one side of the split between *static* tables, which are built once, and *dynamic* ones, which change as you go.

How long you search depends on how much room you allow. Eight keys into exactly eight slots works for about 1 seed in 416. Give them 64 slots, which is $n^2$, and most seeds work. The [classic construction](https://www.cs.princeton.edu/courses/archive/fall09/cos521/Handouts/storingasparse.pdf) gets both: hash into $n$ buckets, then give each bucket its own small collision-free table. Constant time in the worst case, linear space.

## Growing: the part nobody warned me about

All of these need the table to be reasonably empty, so when it fills up you make a bigger one. The home of a key depends on the size of the table, so every key has to be placed again.

If you double each time, the average still works out. Each key gets moved a small, constant number of times over its life, so an insert is O(1) *amortised*. Lectures usually stop there.

But "amortised" is about the total. It says nothing about the one insert that did all the work.

::: widget pays

The total is the same in both. But if that insert was an order you wanted to cancel, the average is no comfort.

So you can spread it out: keep the old table and the new one side by side, and move a little on every operation. Redis [has done this for years](https://www.openmymind.net/Back-To-Basics-Hasthables-Part-2/). It's harder with a Swiss table, because the path a key takes depends on the size of the table, so you can't have half of it moved. Go gets around that by splitting a big map into many small tables and growing them one at a time.

## So I built one

KAIROS started as the textbook version, and each version after that exists because of what the last one was slow at. The designs are easier to see than to describe:

::: widget storage

**The first version** was a vector of vectors. With 100,000 string keys, the insert that triggered the last resize took 18.3 ms (median of 12 runs on an M1 Pro, like the next two numbers). The surprise was where the time went: in most runs, destroying the old buckets took longer than moving the entries.

**So the entries stopped moving.** They went into one big array, and the buckets just held positions in it. Growing now means rewriting numbers, and the same insert took 2.05 ms.

**Then the rewriting got spread out.** Each new key does three small steps of the move. A step relinks one entry, or passes one empty bucket. The resize dropped to 0.18 ms, and the slowest insert turned out to be somewhere else entirely: the big array filling up and being copied.

**So the array became blocks of 256.** When it's full, you add a block. Nothing gets copied, and a pointer to an entry stays good for as long as the entry does.

::: widget demo name=grow

### Why chaining?

After all of that, KAIROS uses the oldest trick in this post. That isn't nostalgia. In a chain, moving an entry to the new table means changing three numbers, wherever it sits and whatever is around it:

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

So a step has a fixed size, and you can prove that three of them are enough. A table with $m$ buckets grows when it's three quarters full, so there are $m$ buckets to pass and $\frac{3}{4}m$ entries to move. At least $\frac{3}{4}m$ new keys arrive before the next resize, counting the one that started this one, and

$$
3\cdot\tfrac{3}{4}m=\tfrac{9}{4}m\;\geq\;\tfrac{7}{4}m.
$$

The old table is always gone before the new one fills up, even if every key lands in the same bucket.

### What it cost

::: widget demo name=tail

KAIROS had the shortest worst pause of the four maps in all 16 rounds, at 215 µs against 742 µs for the next best. It also had the *slowest* 99.9th percentile, because many inserts now do a little extra. And Abseil builds the whole table more than twice as fast.

There are two more things I'd want to know before using it:

- **It trusts your hash.** KAIROS uses a power of two and `std::hash` as it comes, which is exactly the trap from the first figure. Put in 100,000 multiples of 1,024 and they share 256 of its 262,144 buckets, with chains up to 391 long. If your keys look like that, pass in a hash that mixes.
- **The new array of buckets is still allocated and cleared in one go.** That's most of what's left of the pause.

## So which one do you want?

| If you | Use | Because |
| :--- | :--- | :--- |
| just want it fast | a Swiss table | Few cache misses, and it can run nearly full |
| need pointers that stay valid | chaining, like `std::unordered_map` | Entries never move |
| need a hard limit on lookups | cuckoo hashing | Two looks at most |
| know every key in advance | perfect hashing | One look, no collisions |
| can't have one slow insert | something that grows in steps | No single caller pays for the resize |
| know how many keys are coming | any of them, with `reserve` | No resize at all |

That last row is worth more than most of this post. With space reserved up front, the worst pauses of all four maps I measured were within 9 µs of each other.

## Conclusion

"It's O(1)" is true, and it leaves out nearly everything interesting: which memory you touch, how full the table is, and who gets stuck with the bill when it grows.

None of these designs is the best one. Each picks something to be good at and pays for it somewhere else, and most of the work is working out which of those you can afford.

And for regular Two Sum, `std::unordered_map` is still fine.

---

## Further reading

- [Swiss Tables design notes](https://abseil.io/about/design/swisstables) (Abseil)
- [Faster Go maps with Swiss Tables](https://go.dev/blog/swisstable) (the Go blog, and very readable)
- [Cuckoo Hashing for Undergraduates](https://www.cs.princeton.edu/courses/archive/fall09/cos521/Handouts/cuckooundergrad.pdf) (Rasmus Pagh)
- [Robin Hood hashing really has constant average search cost and variance in full tables](https://arxiv.org/abs/1605.04031v1) (Poblete and Viola)
- [Growing a hash map without the pause](../../research/kairos/) (my write-up of KAIROS)
