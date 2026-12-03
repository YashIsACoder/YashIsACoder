---
title: Fast Fourier Transform for Algorithms
date: 2026-12-03
summary: It's not just important for signals processing
---

## Motivation

Fast Fourier Transform (FFT) is arguably one of the most revolutionary algorithms out there. In fact, it made the [list of ten of the most influential algorithms of the 20th century](https://www.andrew.cmu.edu/course/15-355/misc/Top%20Ten%20Algorithms.html).

Whilst studying COMP3821, I thought it'd be quite interesting to dive into FFT from a non-EE (electrical engineering) background, where it's used for signal processing and other boring stuff that actually has real-world impact.

Rather, we'll look at how we can abuse polynomials to tackle seemingly unrelated combinatorial problems. If you've ever wondered why we're suddenly using polynomials in an algorithms course, this will hopefully answer that.

---

## 1. How does FFT actually work?

### 1.1. Multiplying polynomials is surprisingly expensive

Suppose we have two rather unremarkable polynomials:

$$
\begin{aligned}
P(x) &= 1+2x+3x^2, \\
Q(x) &= 4+5x+6x^2.
\end{aligned}
$$

If we wanted to multiply them, we'd essentially be doing what we've been doing since high school: multiplying every term in one polynomial by every term in the other.

```text
                  P(x)
             1       2x      3x²
          ┌───────┬───────┬───────┐
      4   │   4   │   8x  │ 12x²  │
          ├───────┼───────┼───────┤
Q(x)  5x  │   5x  │ 10x²  │ 15x³  │
          ├───────┼───────┼───────┤
      6x² │  6x²  │ 12x³  │ 18x⁴  │
          └───────┴───────┴───────┘
```

Collecting terms of the same degree gives us

$$
R(x)=4+13x+28x^2+27x^3+18x^4.
$$

Nothing particularly fascinating here, until we consider polynomials with a million coefficients. If both polynomials have $n$ coefficients, we're doing $n^2$ pairwise multiplications.

I'd only be happy with a quadratic runtime if I was getting it for something like [APSP](https://en.wikipedia.org/wiki/Floyd%E2%80%93Warshall_algorithm) but I want to multiply polynomials as fast as possible, especially really large ones.

So how do we get around this?

### 1.2. The trick: change the representation

Generally, when we think of a polynomial, we think of its coefficients. For instance,

$$
P(x)=1+2x+3x^2
$$

is represented by the array $[1,2,3]$. This is rather intuitively called the **coefficient representation**.

However, think back to high school. Given two points with distinct $x$-coordinates, we can uniquely determine a straight line passing through them. Given three such points, we can uniquely determine a polynomial of degree at most two.

More generally:

> A polynomial of degree at most $d$ is uniquely determined by its values at $d+1$ distinct points.

We could therefore represent the same polynomial by its values instead.

```text
    Coefficient representation          Point-value representation

        degree  0   1   2                  x     P(x)
                ┌───┬───┬───┐              ───────────
                │ 1 │ 2 │ 3 │      ⇄       0       1
                └───┴───┴───┘              1       6
                                           2      17

                     Same polynomial, different information format.
```

The reason this is useful is almost embarrassingly simple. If $R(x)=P(x)Q(x)$, then

$$
\boxed{R(t)=P(t)Q(t).}
$$

In other words, if we already know the values of both polynomials at the same points, we can just multiply corresponding values.

For our example, the product has degree four, so we need **five** points, not three. Let's evaluate both polynomials at $0,1,2,3,4$.

| Evaluation point $t$ | $P(t)$ | $Q(t)$ | $R(t)=P(t)Q(t)$ |
| :---: | ---: | ---: | ---: |
| 0 | 1 | 4 | 4 |
| 1 | 6 | 15 | 90 |
| 2 | 17 | 38 | 646 |
| 3 | 34 | 73 | 2482 |
| 4 | 57 | 120 | 6840 |

```text
     P:    1      6      17      34      57
           ×      ×       ×       ×       ×
     Q:    4     15      38      73     120
           ↓      ↓       ↓       ↓       ↓
     R:    4     90     646    2482    6840
```

Once we're in this representation, multiplying two polynomials at $N$ points takes just $O(N)$ time. We can then recover the coefficients of the product using interpolation.

Of course, there's no such thing as a free lunch. We still have to convert coefficients into values and then convert the product's values back into coefficients. If either conversion takes quadratic time, we've essentially just moved our problem elsewhere and congratulated ourselves for doing so.

This is where FFT comes in.

### 1.3. Divide and Conquer: stop evaluating everything twice

Suppose we have

$$
P(x)=a_0+a_1x+a_2x^2+a_3x^3.
$$

Let's separate the even and odd powers:

$$
P(x)=\underbrace{(a_0+a_2x^2)}_{\text{even powers}}
     +x\underbrace{(a_1+a_3x^2)}_{\text{odd powers}}.
$$

Define two smaller polynomials

$$
\begin{aligned}
E(x)&=a_0+a_2x, \\
O(x)&=a_1+a_3x.
\end{aligned}
$$

Then we can evaluate the original polynomial as

$$
\begin{aligned}
P(x)  &=E(x^2)+xO(x^2), \\
P(-x) &=E(x^2)-xO(x^2).
\end{aligned}
$$

Notice that since $(-x)^2=x^2$, both evaluations require the exact same two smaller evaluations. The only difference is whether we add or subtract the odd contribution.

```text
                  E(x²)       x · O(x²)
                     │             │
                     ├──────┬──────┤
                     │      │      │
                     ▼      │      ▼
                    (+)     │     (−)
                     │             │
                     ▼             ▼
                    P(x)         P(−x)

              Two smaller evaluations reused twice.
```

For instance, let $P(x)=1+2x+3x^2+4x^3$. To evaluate it at both $2$ and $-2$, we only need

$$
E(4)=1+3(4)=13,\qquad O(4)=2+4(4)=18.
$$

From these two numbers alone,

$$
\begin{aligned}
P(2)&=13+2(18)=49, \\
P(-2)&=13-2(18)=-23.
\end{aligned}
$$

So rather than evaluating our original polynomial independently at every point, we can reuse computations between pairs of points.

Now imagine doing the same thing recursively to $E$ and $O$.

Yep, more Divide and Conquer shenanigans.

### 1.4. Why on earth are we using complex numbers?

There's a slight issue with our choice of evaluation points. We need a set of points such that:

- Every point $x$ has a corresponding point $-x$.
- Squaring the points merges each pair into a single point.
- The resulting set of points has the same property, so we can do it all over again.

Unfortunately, ordinary real numbers aren't particularly cooperative with that last requirement. Squaring real numbers gives us non-negative numbers, so we lose our pairs of opposites.

Enter the **roots of unity**. The $N$-th roots of unity are the $N$ complex solutions to

$$
z^N=1.
$$

For example, the fourth roots of unity are $1,i,-1,-i$.

```text
                     Im
                      ↑
                    i ●
                      │
                      │
              −1 ●────┼────● 1   → Re
                      │
                      │
                   −i ●
```

Now look at what happens when we square them:

```text
       4th roots          2nd roots         1st root

           1 ───┐
                ├──────────  1 ───┐
          −1 ───┘                 │
                                  ├────────── 1
           i ───┐                 │
                ├────────── −1 ───┘
          −i ───┘

               square            square
```

Four distinct points become two, then two become one. And at each nontrivial level, we still have opposite pairs.

More formally, define

$$
\omega_N=e^{2\pi i/N}.
$$

The evaluation points are $1,\omega_N,\ldots,\omega_N^{N-1}$. When $N$ is even, they satisfy

$$
\underbrace{\omega_N^{j+N/2}=-\omega_N^j}_{\text{opposite points}},
\qquad
\underbrace{\omega_N^{2j}=\omega_{N/2}^{j}}_{\text{half as many distinct points}}.
$$

For powers of two, this structure persists throughout the recursion. We're not being performative, the exact cyclic properties are the **only reason** we can actually invert the process and get our original numbers back.

### 1.5. The Fast Fourier Transform

Suppose $N$ is a power of two and our polynomial has at most $N$ coefficients (padding with zeros as necessary). We want to evaluate it at all $N$ roots of unity.

We split the coefficients into even and odd indices, recursively evaluate those two smaller polynomials at the $N/2$-th roots of unity, then combine the results.

```text
                 FFT(a₀, a₁, a₂, a₃, a₄, a₅, a₆, a₇)
                                │
                ┌───────────────┴───────────────┐
                ▼                               ▼
       FFT(a₀, a₂, a₄, a₆)             FFT(a₁, a₃, a₅, a₇)
             /         \                     /         \
            ▼           ▼                   ▼           ▼
        (a₀, a₄)    (a₂, a₆)            (a₁, a₅)    (a₃, a₇)
          /  \        /  \                /  \        /  \
         a₀  a₄      a₂  a₆              a₁  a₅      a₃  a₇

       Combine upwards: O(N) work at each of log₂ N levels.
```

For each $0\leq j<N/2$, let $E_j=E(\omega_{N/2}^j)$ and $O_j=O(\omega_{N/2}^j)$. The combine step is simply

$$
\begin{aligned}
y_j       &= E_j+\omega_N^j O_j, \\
y_{j+N/2} &= E_j-\omega_N^j O_j.
\end{aligned}
$$

We do this for $N/2$ pairs, giving us all $N$ evaluations in linear time at the current level. This gives the recurrence

$$
T(N)=2T(N/2)+\Theta(N).
$$

By our good friend the Master Theorem (case 2 to be exact),

$$
\boxed{T(N)=\Theta(N\log N).}
$$

Strictly speaking, the discrete Fourier transform (DFT) is the transformation itself, whilst FFT refers to algorithms which compute it efficiently. We're using the DFT as a way of evaluating polynomials.

To go in the other direction, the **inverse FFT** uses the same recursive structure with inverse roots of unity, followed by division by $N$.

### 1.6. Putting it all together

```text
     Coefficients P                    Coefficients Q
            │                                  │
            ▼                                  ▼
           FFT                                FFT
            │                                  │
            ▼                                  ▼
        Values P                           Values Q
            └────────────────┬─────────────────┘
                             ▼
                   Pointwise multiplication
                             │
                             ▼
                         Values R
                             │
                             ▼
                        Inverse FFT
                             │
                             ▼
                    Coefficients R = P · Q
```

The forward transforms and inverse transform each take $O(N\log N)$ time; the pointwise multiplication takes $O(N)$.

One important detail: if our two polynomials have degrees $p$ and $q$, their product can have degree $p+q$. We therefore choose the smallest power of two satisfying

$$
N\geq p+q+1
$$

and pad both coefficient arrays with zeros. This avoids higher-degree terms wrapping around into lower degrees.

If $D$ bounds both degrees and $D\geq 2$, then $N=O(D)$, so polynomial multiplication takes

$$
\boxed{O(D\log D)}.
$$

This is the part of FFT that I personally find rather elegant. We haven't made the original quadratic algorithm slightly faster. We've changed the representation of our problem entirely.

---

## 2. Convolution: why polynomials?

Convolution is another of those names which you never really hear outside of technical classes, such as computer vision (yep, that's what the C in CNN stands for, before transformers started stealing the limelight).

Suppose we have two polynomials

$$
P(x)=\sum_{i=0}^{p}a_i x^i,
\qquad
Q(x)=\sum_{j=0}^{q}b_j x^j.
$$

Multiplying them involves excessive use of the following rather trivial identity:

$$
x^i\cdot x^j=x^{i+j}.
$$

If we write their product as $R(x)=\sum_{k=0}^{p+q}c_kx^k$, then

$$
\boxed{c_k=\sum_{i+j=k}a_i b_j.}
$$

This operation on the coefficient arrays is what we call **convolution**. We treat coefficients outside their original ranges as zero.

```text
                           j
                  0        1        2
             ┌────────┬────────┬────────┐
          0  │ a₀b₀   │ a₀b₁   │[a₀b₂]  │
             ├────────┼────────┼────────┤
      i   1  │ a₁b₀   │[a₁b₁]  │ a₁b₂   │
             ├────────┼────────┼────────┤
          2  │[a₂b₀]  │ a₂b₁   │ a₂b₂   │
             └────────┴────────┴────────┘

           c₂ = a₀b₂ + a₁b₁ + a₂b₀
                └── all pairs with i + j = 2 ──┘
```

Notice that we've grouped together all pairs of indices satisfying $i+j=k$, and aggregated their contributions.

This is the entire reason we care about polynomials. By choosing what our exponents and coefficients represent, we can get this multiplication to do the counting for us.

Whenever I'm looking at a potential FFT problem, I generally want to answer four questions:

1. **Exponents:** What relationship do they encode? Values, positions, number of items picked?
2. **Coefficients:** What does each contribution represent? Frequencies, existence, matches, costs?
3. **Extraction:** Which coefficient actually answers my question?
4. **Size:** How large is my polynomial going to be?

That last question is particularly important, because FFT isn't going to be doing us many favours if we've just constructed a polynomial of degree $10^{18}$.

For convenience, I'll use $[x^k]F(x)$ to mean the coefficient of $x^k$ in $F(x)$.

---

## 3. Example 1 — Pairwise sums and differences

### 3.1. Pairwise sums: Two Sum on steroids

Suppose all elements of arrays $A$ and $B$ are integers between $0$ and $U$. We want to know, for **every** possible target $k$, how many index pairs $(i,j)$ satisfy $A[i]+B[j]=k$.

We can obviously enumerate all pairs in $O(|A||B|)$ time. But rather than considering each element separately, let's group identical values together.

Let $f_A(v)$ and $f_B(v)$ denote the frequencies of value $v$ in the respective arrays. Define

$$
P(x)=\sum_{v=0}^{U}f_A(v)x^v,
\qquad
Q(x)=\sum_{w=0}^{U}f_B(w)x^w.
$$

Then

$$
\boxed{[x^k](PQ)=\sum_{v+w=k}f_A(v)f_B(w).}
$$

Why do we multiply the frequencies? If we have two occurrences of $v$ and three occurrences of $w$, we have $2\cdot3=6$ ways to pick such a pair.

**Worked example.** Let $A=[1,1,3]$ and $B=[0,2,3]$.

```text
        value:   0   1   2   3
        f_A:     0   2   0   1
        f_B:     1   0   1   1
```

Our polynomials are $P(x)=2x+x^3$ and $Q(x)=1+x^2+x^3$. Multiplying them gives

$$
P(x)Q(x)=2x+3x^3+2x^4+x^5+x^6.
$$

```text
   Target sum:       0   1   2   3   4   5   6
                    ┌───┬───┬───┬───┬───┬───┬───┐
   Number of pairs: │ 0 │ 2 │ 0 │ 3 │ 2 │ 1 │ 1 │
                    └───┴───┴───┴───┴───┴───┴───┘
                                  ↑
                           (1,2), (1,2), (3,0)
```

The coefficient of $x^3$ is three, exactly the number of ways to make three. Note that the two occurrences of $(1,2)$ correspond to distinct index pairs.

We construct the arrays in $O(|A|+|B|+U)$ time, multiply them in $O(U\log U)$ time (for $U\geq 2$), and can subsequently answer any target query in $O(1)$ time.

$$
\boxed{O(|A|+|B|+U\log U)}
$$

**Bonus:** Think of calculating the full distribution of the sum of two independent dice, or combining two sets of possible financial outcomes under an independence assumption. Normalised frequencies give probabilities rather than counts.

There's also [LeetCode 1865 — Finding Pairs With a Certain Sum](https://leetcode.com/problems/finding-pairs-with-a-certain-sum/), which is essentially asking the same counting question but includes updates to one of the arrays. FFT is attractive for a *static*, bounded-range version with many queries. The actual LeetCode problem is better suited to frequency maps because of the updates and large values. 

And for regular Two Sum, please just use a hash map.

### 3.2. Pairwise differences: reverse one polynomial

Okay, but suppose we want differences instead. We want to count pairs satisfying $v-w=k$.

The problem is that negative exponents aren't particularly convenient for our coefficient arrays. Rather than introducing $x^{-w}$, we can shift all the exponents by $U$ and reverse the second frequency array.

```text
                exponent   0   1   2   3
         Original f_B:     1   0   1   1
         Reversed f_B:     1   1   0   1

         Original value w becomes exponent U − w.
```

We keep $P$ the same, but define

$$
Q_{\mathrm{rev}}(x)=\sum_{w=0}^{U}f_B(w)x^{U-w}.
$$

Every pair now contributes at degree

$$
v+(U-w)=U+(v-w).
$$

Hence

$$
\boxed{\#\{(i,j):A[i]-B[j]=k\}
=[x^{U+k}]\bigl(PQ_{\mathrm{rev}}\bigr).}
$$

For our previous example, the difference counts are

```text
   Difference k:       −3  −2  −1   0   1   2   3
   Exponent U + k:      0   1   2   3   4   5   6
   Number of pairs:     0   2   2   1   3   0   1
                                        ↑
                              (1,0), (1,0), (3,2)
```

Same complexity as before, just with a slight modification to our encoding.

The general takeaway is that **reversing one polynomial converts an additive relationship into a subtractive one**. This will be particularly useful in the next example.

---

## 4. Example 2 — Sequence alignment

Suppose we have a long sequence $T$ of length $n$ and a shorter pattern $P$ of length $m\leq n$. For every starting position $k$, we want to calculate a dot product:

$$
S(k)=\sum_{j=0}^{m-1}T[k+j]P[j].
$$

We could slide the pattern along our sequence and calculate each dot product separately, taking $$O((n-m+1)m)$$ time but once again I'm not happy with quadratic unless its for APSP. Sorry, we'll have to go the long (but cooler) route.

Consider $T=[2,1,3,4,2]$ and $P=[1,2,1]$.

```text
   Text index:       0   1   2   3   4
   T:                2   1   3   4   2

   P at shift 0:     1   2   1             score =  7
   P at shift 1:         1   2   1         score = 11
   P at shift 2:             1   2   1     score = 13
```

Notice that positions $i$ in the text and $j$ in the pattern are aligned at shift $k$ if

$$
i=k+j\quad\Longleftrightarrow\quad i-j=k.
$$

Cool, a subtractive relationship. We already know what to do.

Define

$$
\begin{aligned}
F(x)&=\sum_{i=0}^{n-1}T[i]x^i, \\
G(x)&=\sum_{j=0}^{m-1}P[j]x^{m-1-j}.
\end{aligned}
$$

A pair of positions contributes at degree $i+m-1-j$. Consequently, it contributes to degree $m-1+k$ if and only if $i-j=k$.

$$
\boxed{S(k)=[x^{m-1+k}](FG).}
$$

For our example, the convolution produces the following coefficients:

```text
    Degree:      0    1    2    3    4    5    6
               ┌────┬────┬────┬────┬────┬────┬────┐
    Product:   │  2 │  5 │  7 │ 11 │ 13 │  8 │  2 │
               └────┴────┴────┴────┴────┴────┴────┘
                           └───────────┘
                            valid shifts
                             0   1   2
```

We only examine degrees $m-1,\ldots,n-1$, which correspond to the pattern lying entirely within the text. Everything outside represents a partial overlap.

The product has degree at most $n+m-2=O(n)$, so we can compute all these dot products in $O(n\log n)$ time.

For a very short pattern, the direct method may be faster however FFT is particularly appealing when both sequences are long.

**Bonus:** Template matching in computer vision is essentially a two-dimensional version of this idea. We slide a small image over a larger image and measure similarity via correlation (often with normalisation). Similarly, we can locate a known waveform in a long recording. I suppose the electrical engineers do have a point after all.

---

## 5. Example 3 — Minimum Hamming distance

Suppose we have a binary text $T$ of length $n$ and a binary pattern $P$ of length $m\leq n$. We want to find the substring of length $m$ that most closely resembles the pattern, measuring similarity by the number of mismatching positions.

The **Hamming distance** between equal-length strings is simply how many corresponding characters differ.

```text
   T:                1   0   1   1   0

   P at shift 0:     1   1   0             distance = 2
   Mismatches:           ×   ×

   P at shift 1:         1   1   0         distance = 2
   Mismatches:           ×       ×

   P at shift 2:             1   1   0     distance = 0
```

Since we're trying to count mismatches, let's think about when a mismatch occurs.

| Text bit | Pattern bit | Contribution |
| :---: | :---: | :---: |
| 0 | 0 | 0 |
| 0 | 1 | 1 |
| 1 | 0 | 1 |
| 1 | 1 | 0 |

There are exactly two ways we can have a mismatch: text 1 with pattern 0, or text 0 with pattern 1. We can count these cases separately and add them together.

Define the following four indicator polynomials:

$$
\begin{aligned}
T_1(x)&=\sum_{i=0}^{n-1}T[i]x^i, &
T_0(x)&=\sum_{i=0}^{n-1}(1-T[i])x^i, \\
P_1(x)&=\sum_{j=0}^{m-1}P[j]x^{m-1-j}, &
P_0(x)&=\sum_{j=0}^{m-1}(1-P[j])x^{m-1-j}.
\end{aligned}
$$

The pattern is reversed for exactly the same reason as before. We want to count contributions from positions satisfying $i-j=k$.

```text
        Text contains 1         Pattern contains 0 (reversed)
              T₁        ── × ──        P₀
                              │
                              ▼
                        Count 1 vs 0
                              │
                              + ─────────────► Total mismatches
                              │
                        Count 0 vs 1
                              ▲
                              │
              T₀        ── × ──        P₁
        Text contains 0         Pattern contains 1 (reversed)
```

Consequently, we calculate

$$
\boxed{C(x)=T_1(x)P_0(x)+T_0(x)P_1(x).}
$$

The Hamming distance at shift $k$ is

$$
H(k)=[x^{m-1+k}]C(x).
$$

**Worked example.** For $T=10110$ and $P=110$, we get

$$
\begin{aligned}
T_1(x)&=1+x^2+x^3, & T_0(x)&=x+x^4, \\
P_1(x)&=x^2+x, & P_0(x)&=1.
\end{aligned}
$$

Expanding the two products and adding gives

$$
C(x)=1+2x^2+2x^3+x^5+x^6.
$$

| Shift $k$ | Substring | Coefficient | Hamming distance |
| :---: | :---: | :---: | :---: |
| 0 | `101` | $c_2$ | 2 |
| 1 | `011` | $c_3$ | 2 |
| 2 | `110` | $c_4$ | 0 |

We return zero. It is important that we only examine valid alignments, as an incomplete alignment may also have a suspiciously low mismatch count.

**Why is this correct?** A pair $(i,j)$ contributes to $[x^{m-1+k}]C(x)$ precisely when

$$
i+m-1-j=m-1+k\quad\Longleftrightarrow\quad i=k+j.
$$

Thus the coefficient counts precisely aligned positions. The two products count mutually exclusive and exhaustive mismatch types, so the sum is the Hamming distance. Taking the minimum across valid shifts gives the optimum.

Two convolutions and a linear scan take $O(n\log n)$ time in total.

**A nice little optimisation.** For binary strings, we can actually do it with one convolution by encoding bits as $-1$ and $+1$. Matching bits multiply to $+1$, mismatches to $-1$. If the resulting dot product is $S(k)$, then

$$
S(k)=(m-H(k))-H(k)=m-2H(k),
\qquad
\boxed{H(k)=\frac{m-S(k)}{2}.}
$$

Same problem, different encoding. This is why it's worth thinking about what the coefficients represent before rushing into the implementation.

**Bonus:** This is a generalisation of [LeetCode 28 — Find the Index of the First Occurrence in a String](https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/): exact matching asks whether the Hamming distance is zero. KMP gives linear time for exact matching, but it doesn't give us the Hamming distance at every shift. That is what we're getting from these convolutions.

---

## 6. Example 4 — Wildcard matching

Let's make our string matching problem slightly more annoying. Suppose the pattern contains a wildcard `?`, which matches any one character.

```text
   Text:       A   C   G   T   A
   Pattern:    A   ?   G              match
               ✓   ·   ✓

   Pattern:        A   ?   G          no match
                   ×   ·   ×
```

For binary strings, we can simply give wildcard positions coefficient zero in both indicator polynomials from the previous example. This means they contribute to neither mismatch type.

For a larger alphabet, there's a rather neat algebraic trick that lets us avoid doing one convolution for every character.

Assign each ordinary character a distinct positive integer, and assign the wildcard the value zero. We want a function of two encoded characters which is zero for a match and strictly positive for a mismatch.

Consider

$$
g(a,b)=ab(a-b)^2.
$$

| Condition | Value of $g(a,b)$ |
| :--- | :---: |
| $a=b$ | 0 |
| $a=0$ (wildcard) | 0 |
| $b=0$ (wildcard) | 0 |
| $a,b>0$ and $a\neq b$ | $>0$ |

The fact that this function is non-negative is important. We can't have a positive mismatch contribution cancelled out by a negative one.

Now expand:

$$
\boxed{g(a,b)=a^3b-2a^2b^2+ab^3.}
$$

Each term is a product of something depending only on the text character and something depending only on the pattern character. In other words, we can compute each term using convolution!

Define

$$
F_r(x)=\sum_{i=0}^{n-1}T[i]^r x^i,
\qquad
G_r(x)=\sum_{j=0}^{m-1}P[j]^r x^{m-1-j}.
$$

The total mismatch score is encoded in

$$
\boxed{C(x)=F_3(x)G_1(x)-2F_2(x)G_2(x)+F_1(x)G_3(x).}
$$

At shift $k$, the coefficient at degree $m-1+k$ is the sum of $g$ over all aligned characters. The alignment is valid if and only if that coefficient is zero.

Three convolutions give us an $O(n\log n)$ arithmetic-time algorithm, regardless of alphabet size. The score is not the number of mismatches; it is merely a non-negative quantity that detects whether any mismatch exists.

---

## 7. Example 5 — Counting combinations with generating polynomials

So far, we've mostly been using polynomials to calculate relationships between pairs of things. But what if we're interested in combining multiple independent choices?

Suppose we have

1. two red horses,
2. three blue horses,
3. and one green horse. 

Horses of the same colour are indistinguishable. We want to know how many distinct collections of exactly three horses we can choose. (Horses because I don't care about balls)

For each colour, write down a polynomial representing all allowed choices:

$$
\begin{aligned}
R(x)&=1+x+x^2, \\
B(x)&=1+x+x^2+x^3, \\
G(x)&=1+x.
\end{aligned}
$$

For instance, the term $x^2$ in $R$ represents choosing two red horses. Its coefficient is one because there is only one such choice when horses of the same colour are indistinguishable.

Multiplying these polynomials selects one term from each, adds the exponents, and counts how many choices give the same total.

```text
      Red        Blue       Green        Total
       0    +      3    +      0     =     3
       1    +      2    +      0     =     3
       2    +      1    +      0     =     3
       0    +      2    +      1     =     3
       1    +      1    +      1     =     3
       2    +      0    +      1     =     3
       └───────────────────────┘
             six valid choices
```

In fact,

$$
R(x)B(x)G(x)=1+3x+5x^2+6x^3+5x^4+3x^5+x^6.
$$

So the answer is $[x^3](RBG)=6$.

More generally, suppose there are $c$ colours, colour $i$ has $H_i$ horses, and we want exactly $k$ horses. Define

$$
P_i(x)=\sum_{j=0}^{\min(H_i,k)}x^j.
$$

Our answer is

$$
\boxed{[x^k]\prod_{i=1}^{c}P_i(x).}
$$

We can discard terms of degree greater than $k$ after every multiplication (we call this polynomial truncation) . Since future exponents are non-negative, those terms can never contribute to degree $k$ later on.

Successively multiplying these **truncated polynomials** with FFT gives $O(ck\log(k+1))$ arithmetic time for $k\geq 1$. 

A balanced multiplication tree can be helpful for products of many polynomials, although the best strategy depends on their degrees and truncation. 

For these particular contiguous choice ranges, a sliding-window DP can achieve $O(ck)$, so FFT isn't necessarily the best algorithm for the horses problem itself but its just another example.

The two things to take away are:

> Addition represents alternative choices.

> Multiplication represents combining independent choices.

---

## 8. Example 6 — Circular alignment

Everything we've done with sequence alignment so far assumes that our text is linear. What if it wraps around?

Suppose we want to compare two sequences of length $n$ under every possible circular shift.

Rather than doing anything particularly clever with modular arithmetic, we can just duplicate one of the sequences.

```text
   Original:        A   B   C   D

   Duplicated:      A   B   C   D   A   B   C   D
                    └───────────┘                 shift 0: ABCD
                        └───────────┘             shift 1: BCDA
                            └───────────┘         shift 2: CDAB
                                └───────────┘     shift 3: DABC
```

Every possible rotation now appears as an ordinary contiguous substring in the duplicated sequence, starting at one of the indices $0,\ldots,n-1$.

So we can just take our existing sequence alignment or Hamming distance algorithm and run it on the duplicated text and original pattern. The coefficient we want for rotation $k$ is still

$$
[x^{n-1+k}]C(x),\qquad 0\leq k<n,
$$

where $C$ is the polynomial encoding our desired alignment score.

Doubling the text's length doesn't change the asymptotic runtime, so we get all circular alignment scores in $O(n\log n)$ time.

---

## 9. Some caveats before we start FFT-ing everything

### The degree matters more than the number of input elements

For our pairwise sum example, we see the polynomial has degree $U$, not $|A|$ or $|B|$. If the arrays contain only a few hundred elements but their values span billions, a dense convolution may be a rather terrible idea.

Coordinate compression doesn't generally fix this, because it doesn't preserve addition or subtraction. Mapping $[1,3,100]$ to $[0,1,2]$ makes $1+100$ and $3+3$ appear to have the same compressed sum, despite their original sums being different.

If the values lie in a narrow interval starting at a large number, shifting by a constant does preserve the relevant relationships with a known offset. That's a useful alternative to coordinate compression.

### Padding isn't optional

FFT multiplication without sufficient padding computes a cyclic convolution: terms whose exponents are at least $N$ wrap around modulo $N$.

```text
    Insufficient length N = 4

    x³ · x² = x⁵       →       x¹   (since 5 mod 4 = 1)

    Sufficient length N = 8

    x³ · x² = x⁵       →       x⁵   (no wraparound)
```

For ordinary polynomial multiplication, use some  $N\geq p+q+1$ where $N$ is divisible by 2. Circular alignment in the previous example was handled deliberately by duplicating the input; accidental wraparound here is not the same thing.

### Floating-point precision and NTT

A conventional complex FFT uses floating-point arithmetic, so an integer result might come back as something like $5.9999999998$ instead of $6$. Rounding can recover the intended integer only if the absolute error is less than $1/2$.

For exact modular convolution we can use a related algorithm called the **Number Theoretic Transform (NTT)**, which works in modular arithmetic. For a prime modulus $p$, a radix-2 transform of length $N$ requires a suitable primitive $N$-th root of unity modulo $p$; in particular, $N$ must divide $p-1$.

The commonly used modulus $998244353=119\cdot2^{23}+1$ supports power-of-two transform lengths up to $2^{23}$. Other moduli may require multiple NTTs and reconstruction or other techniques. Simply replacing complex numbers with integers modulo $10^9+7$ is not going to magically work.

Also, the complexities throughout this post count arithmetic operations. If our coefficients are arbitrarily large exact integers, their bit lengths affect the actual running time.

### FFT has constants too

FFT isn't a magic wand for turning every quadratic algorithm into a near-linear one. It only helps when we can express the operation we care about as convolution (or a related transform), and when the size of that convolution is manageable. For small inputs, sparse data, dynamic updates or one-off queries, simpler algorithms might be preferable.

---

## 10. What to look for in an FFT problem

Here's the little pattern bank I'd keep in my head rather than memorising every possible application.

| Problem | Exponent trick | Coefficient meaning / extraction |
| :--- | :--- | :--- |
| Pairwise sums | $v+w$ | Frequencies; extract $[x^k]$ |
| Pairwise differences | $v+U-w$ | Frequencies; extract $[x^{U+k}]$ |
| Existence of a sum | Same as pairwise sums | Indicators; test whether coefficient is positive |
| Sequence alignment | $i+m-1-j$ | Dot products; extract $[x^{m-1+k}]$ |
| Hamming distance | Reverse the pattern | Mismatch indicators; sum two convolutions |
| Wildcards | Reverse the pattern | Ignore wildcards or use a non-negative mismatch score |
| Counting combinations | Add quantities selected | Multiply independent choice polynomials; extract target degree |
| Circular alignment | Duplicate the text | Apply ordinary alignment to all valid rotations |

And if you're in 3821, for the correctness proof, the general structure is usually fairly similar:

1. Define what each exponent and coefficient represents.
2. Consider a particular output coefficient.
3. Show that a pair of terms contributes to that coefficient if and only if the required relationship holds.
4. Show that its coefficient contributes the correct amount, with no unintended double-counting.
5. Bound the polynomial degrees, number of convolutions, and preprocessing/extraction costs.

The third step is probably the most important. Most of these problems are really about finding a way to make some desired relationship look like $i+j=k$.

## Conclusion

What I find particularly fascinating about FFT isn't just that we've gone from quadratic time to $O(n\log n)$. It's that so many problems that seemingly have nothing to do with polynomials can be expressed as polynomial multiplication.

Counting combinations, finding the best string alignment, computing the distribution of a sum; all of these end up relying on the same rather trivial identity:

$$
x^a\cdot x^b=x^{a+b}.
$$

Honestly, doing this article feels like the missing piece I was wondering about back in my HSC; especially why polynomials and complex numbers popped up, why roots of unity mattered and so on. 

I don't think this is the last time I'll see FFT, and I might jump into building something using it given how much time I've sunk into this.

---

## Further reading

- [Top Ten Algorithms — Carnegie Mellon University](https://www.andrew.cmu.edu/course/15-355/misc/Top%20Ten%20Algorithms.html)
- [Fast Fourier Transform — CP-Algorithms](https://cp-algorithms.com/algebra/fft.html) (implementations, NTT and applications)
- [LeetCode 1865 — Finding Pairs With a Certain Sum](https://leetcode.com/problems/finding-pairs-with-a-certain-sum/)
