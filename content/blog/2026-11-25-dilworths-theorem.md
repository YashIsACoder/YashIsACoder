---
title: Dilworth's theorem
date: 2026-11-25
tags: [algorithms, graphs]
summary: Relationship between min count to max size
---

I came across this problem while studying flow networks in COMP3821:

> Given an array `A`, split its elements into the **fewest strictly increasing subsequences**. Each subsequence keeps the original order, and every position must belong to exactly one of them.

It looks like a longest increasing subsequence problem, but the answer comes from something called **Dilworth's theorem**. Once you know it, you can solve this in `O(n log n)` with a few lines of code.

## 1. The obvious idea doesn't work

If you've done dynamic programming, you've probably seen the [Longest Increasing Subsequence (LIS)](https://leetcode.com/problems/longest-increasing-subsequence/description/) problem.

It asks for the longest subsequence whose values are strictly increasing. The usual `O(n²)` solution is

$$
\operatorname{dp}[i]
=1+\max_{\substack{j<i\\A[j]<A[i]}}\operatorname{dp}[j],
$$

where the maximum over an empty set is treated as `0`.

```cpp
vector<int> dp(n, 1);
for (int i = 0; i < n; ++i) {
    for (int j = 0; j < i; ++j) {
        if (a[j] < a[i]) {
            dp[i] = max(dp[i], dp[j] + 1);
        }
    }
}
```

So for our problem, it's tempting to do this:

1. Find a longest increasing subsequence.
2. Remove its elements.
3. Repeat until nothing remains.

Surely taking the longest one each time means we need fewer of them? Unfortunately not, since what's left over can be awkward to group.

<details>
<summary><strong>Counterexample (try finding one first)</strong></summary>

Consider

```text
Index:   1  2  3  4  5  6
A:      [1, 2, 4, 1, 3, 4]
```

The only LIS is `[1, 2, 3, 4]`, at positions `1, 2, 5, 6`.

If we remove it, the remaining values are `[4, 1]`. They can't go into the same increasing subsequence, so greedy uses **three**:

```text
Greedy:
  Chain 1: [1, 2, 3, 4]
  Chain 2: [4]
  Chain 3: [1]
```

But you can do it with **two**:

```text
Optimal:
  Chain 1: [1, 2, 4]     (positions 1, 2, 3)
  Chain 2: [1, 3, 4]     (positions 4, 5, 6)
```

</details>

So let's look at it the other way around. What's the largest group of elements where no two can go in the same increasing subsequence?

Each of them needs its own subsequence, so the size of that group is a **lower bound** on our answer.

## 2. Getting a lower bound

Take a different array:

$$
A=[5,2,4,1,3].
$$

Look at `[5, 4, 3]`, at positions `1, 3, 5`. It's decreasing, so no two of these can be in the same increasing subsequence. That means we need at least three.

And three is enough:

```mermaid
flowchart LR
    subgraph C1["Increasing chain 1"]
        a["5 · position 1"]
    end
    subgraph C2["Increasing chain 2"]
        b["2 · position 2"] --> c["4 · position 3"]
    end
    subgraph C3["Increasing chain 3"]
        d["1 · position 4"] --> e["3 · position 5"]
    end
```

So here the lower bound is exactly the answer. Dilworth's theorem says that this always happens.

## 3. Posets, chains and antichains

We need a few definitions before we can state it.

A **partially ordered set** (or **poset**) is a set with a relation that is reflexive, antisymmetric and transitive. It's *partial* because, unlike with ordinary numbers, some pairs of elements can't be compared at all.

For our array, the elements are the positions `1, 2, ..., n`, and we define

$$
i\preceq j
\quad\Longleftrightarrow\quad
\bigl(i=j\bigr)\ \text{or}\ \bigl(i<j\text{ and }A[i]<A[j]\bigr).
$$

So one position comes before another only if both the index and the value go up. That's exactly when two elements can be in the same increasing subsequence.

A **chain** is a set where every pair can be compared. Here, that's a strictly increasing subsequence.

An **antichain** is a set where no pair can be compared. Here, that's a non-increasing subsequence. It's non-increasing rather than strictly decreasing because two equal values can't go in the same *strictly* increasing subsequence either.

| For a poset | For our array |
|---|---|
| Chain | Strictly increasing subsequence |
| Antichain | Non-increasing subsequence |
| Minimum chain partition | Fewest increasing subsequences covering every position |
| Maximum antichain | Longest non-increasing subsequence |

Here's the whole thing for `[3, 1, 2, 4, 3]`. An arrow means the index and the value both go up.

```mermaid
flowchart LR
    p1["1: 3"] --> p4["4: 4"]
    p2["2: 1"] --> p3["3: 2"]
    p2 --> p4
    p2 --> p5["5: 3"]
    p3 --> p4
    p3 --> p5
```

There's no arrow between positions `1` and `5`, since both values are `3`. They can't be compared, so they can't be in the same chain.

## 4. Dilworth's theorem

> In any finite poset, the size of the largest antichain equals the minimum number of chains needed to partition the set.

$$
\boxed{\text{maximum antichain size}=\text{minimum chain-partition size}}
$$

For our array, this becomes:

$$
\boxed{
\begin{gathered}
\text{Minimum number of strictly increasing subsequences}\\
\text{in a partition of } A\\[3pt]
=\\[3pt]
\text{Length of a longest non-increasing subsequence.}
\end{gathered}
}
$$

So we can solve a minimisation problem by solving a maximisation one, which I thought was pretty cool.

One half of this is easy, and it's what we did in section 2. If an antichain has `k` elements, no chain can contain two of them, so we need at least `k` chains.

The other half is the surprising one: you can *always* do it with exactly that many chains. There's a proof in section 6 if you're interested.

Going back to `[1, 2, 4, 1, 3, 4]` from the counterexample, a longest non-increasing subsequence has length `2` (for example, `[4, 1]`), and two is what we got.

> **Careful with equal values:** `[7, 7, 7]` needs three strictly increasing subsequences. Its longest *strictly decreasing* subsequence only has length one, so make sure you use non-increasing.

## 5. The code

Now we just need the length of the longest non-increasing subsequence. If you know the `O(n log n)` binary search solution for LIS, this is almost the same thing with two changes:

- Negate every number, so that non-increasing in `A` becomes non-decreasing in `-A`.
- Use `upper_bound` instead of `lower_bound`, so that equal values can extend the subsequence.

```cpp
#include <algorithm>
#include <vector>
using namespace std;

int minIncreasingChains(const vector<int>& a) {
    vector<long long> tails;

    for (int x : a) {
        long long y = -static_cast<long long>(x);
        auto it = upper_bound(tails.begin(), tails.end(), y);

        if (it == tails.end()) {
            tails.push_back(y);
        } else {
            *it = y;
        }
    }

    return static_cast<int>(tails.size());
}
```

This takes `O(n log n)` time and `O(n)` space. The `long long` is there because negating `INT_MIN` overflows. Note that `tails` has the right length, but it isn't necessarily an actual subsequence of the array.

### What if we want the actual chains?

The code above only gives us the number of chains. To build them, go from left to right and put each value `x` on the chain that ends in the largest value strictly less than `x`. If there isn't one, start a new chain.

So a greedy approach does work, just not the one we started with. Keeping the chain endings in an ordered set makes this `O(n log n)` as well.

<details>
<summary><strong>C++ code for the actual chains</strong></summary>

```cpp
#include <limits>
#include <set>
#include <utility>
#include <vector>
using namespace std;

vector<vector<int>> partitionIntoIncreasingChains(const vector<int>& a) {
    vector<vector<int>> chains;
    // (last value in the chain, unique chain index)
    set<pair<int, int>> ends;

    for (int x : a) {
        auto it = ends.lower_bound({x, numeric_limits<int>::min()});

        if (it == ends.begin()) {
            int id = static_cast<int>(chains.size());
            chains.push_back({x});
            ends.insert({x, id});
        } else {
            --it;  // Largest ending value strictly smaller than x
            int id = it->second;
            ends.erase(it);
            chains[id].push_back(x);
            ends.insert({x, id});
        }
    }

    return chains;
}
```

Every element goes after a smaller one, so each chain is strictly increasing. The number of chains matches the length from the first function.

</details>

## 6. What does this have to do with flow networks?

This is where I first ran into the problem.

Make a DAG whose vertices are the array positions, with an edge `i → j` whenever `i < j` and `A[i] < A[j]`. Every chain is now a path in this DAG, so we want the fewest paths that cover every vertex exactly once. That's a **minimum path cover**, and we can find it with bipartite matching.

```mermaid
flowchart TD
    A["Array A"] --> B["DAG: i → j if i < j and A[i] < A[j]"]
    B --> C["Bipartite graph: left/right copy of each position"]
    C --> D["Maximum matching of size r"]
    D --> E["Minimum chain count = n − r"]
    E --> F["Dilworth: this also equals maximum antichain size"]
```

Why `n − r`? Start with every vertex as its own path, so `n` paths. Each edge in the matching joins two paths into one. The matching makes sure no vertex gets two predecessors or two successors, and since the graph is acyclic we can't make a cycle.

The matching itself can be found with max flow. It's slower than the binary search for arrays, but it works for any poset.

<details>
<summary><strong>A little more maths: proving Dilworth's theorem with matching</strong></summary>

Create a bipartite graph with copies $i_L$ and $i_R$ of each position, and add the edge $(i_L, j_R)$ whenever $i \prec j$.

Let $r$ be the maximum matching size. As above, the minimum chain partition has size $n - r$.

By **Kőnig's theorem**, this graph has a vertex cover of size $r$. Take the positions where neither copy is in the cover. There are at least $n - r$ of them.

They form an antichain: if two of them had $i \prec j$, the edge $(i_L, j_R)$ would have to be covered, so one of their copies would be in the cover.

So we have an antichain of size at least $n - r$. An antichain can't be larger than the number of chains in a partition, and we have a partition with $n - r$ chains. So the largest antichain has size exactly $n - r$.

</details>

## 7. Try one yourself

```text
A = [4, 1, 3, 2]
```

What's the minimum number of strictly increasing subsequences needed to partition this array?

<details>
<summary><strong>Answer</strong></summary>

Three. `[4, 3, 2]` is non-increasing and has length `3`, so we need at least three chains. One way to do it is `[4]`, `[1, 3]`, `[2]`.

</details>

## Conclusion

I started off thinking about how to build increasing subsequences, when the easier question was which elements can't be grouped together. The same idea works for other problems where you want the fewest groups, such as scheduling tasks that depend on each other.

This ended up being one of my favourite surprises from studying flow networks.
