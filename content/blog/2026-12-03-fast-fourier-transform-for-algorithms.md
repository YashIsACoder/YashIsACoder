---
title: Fast Fourier Transform for Algorithms
date: 2026-12-03
summary: It's not just for signal processing
---

## Motivation

The Fast Fourier Transform (FFT) made the [list of the ten most influential algorithms of the 20th century](https://www.andrew.cmu.edu/course/15-355/misc/Top%20Ten%20Algorithms.html).

Whilst studying COMP3821, I thought it'd be quite interesting to dive into FFT from a non-EE (electrical engineering) background, where it's mostly used for signal processing.

Instead, we'll look at how multiplying polynomials can solve counting and string matching problems that don't look related at all. If you've ever wondered why polynomials suddenly show up in an algorithms course, this will hopefully answer that.

## 1. How does FFT actually work?

### 1.1. Multiplying polynomials is slow

Suppose we have two polynomials:

$$
\begin{aligned}
P(x) &= 1+2x+3x^2, \\
Q(x) &= 4+5x+6x^2.
\end{aligned}
$$

To multiply them, we'd do what we've been doing since high school: multiply every term in one by every term in the other.

::: widget poly-grid mode=numbers

Collecting terms of the same degree gives us

$$
R(x)=4+13x+28x^2+27x^3+18x^4.
$$

This is fine for three coefficients, but if both polynomials have $n$ of them we're doing $n^2$ multiplications. With a million coefficients each, that's a trillion. I'd be happy with quadratic for something like [APSP](https://en.wikipedia.org/wiki/Floyd%E2%80%93Warshall_algorithm), but we can do better here.

### 1.2. Changing the representation

When we think of a polynomial, we usually think of its coefficients. For instance,

$$
P(x)=1+2x+3x^2
$$

is represented by the array $[1,2,3]$. This is called the **coefficient representation**.

There's another way to do it. Two points give you exactly one straight line. Three points (with different $x$-coordinates) give you exactly one polynomial of degree at most two. More generally:

> A polynomial of degree at most $d$ is uniquely determined by its values at $d+1$ distinct points.

So we could store the same polynomial by its values instead.

::: widget poly-points

This is useful because of one simple fact. If $R(x)=P(x)Q(x)$, then

$$
\boxed{R(t)=P(t)Q(t).}
$$

So if we know the values of both polynomials at the same points, we can just multiply them.

For our example, the product has degree four, so we need **five** points, not three. Let's evaluate both polynomials at $0,1,2,3,4$.

| Evaluation point $t$ | $P(t)$ | $Q(t)$ | $R(t)=P(t)Q(t)$ |
| :---: | ---: | ---: | ---: |
| 0 | 1 | 4 | 4 |
| 1 | 6 | 15 | 90 |
| 2 | 17 | 38 | 646 |
| 3 | 34 | 73 | 2482 |
| 4 | 57 | 120 | 6840 |

With $N$ points this takes just $O(N)$ time, and we can get the coefficients of the product back using interpolation.

The catch is that we have to convert coefficients into values, and then values back into coefficients. If either of those is quadratic, we haven't gained anything. FFT is what makes the conversions fast.

### 1.3. Divide and conquer

Suppose we have

$$
P(x)=a_0+a_1x+a_2x^2+a_3x^3.
$$

Split it into even and odd powers:

$$
P(x)=\underbrace{(a_0+a_2x^2)}_{\text{even powers}}
     +x\underbrace{(a_1+a_3x^2)}_{\text{odd powers}}.
$$

Now define two smaller polynomials

$$
\begin{aligned}
E(x)&=a_0+a_2x, \\
O(x)&=a_1+a_3x.
\end{aligned}
$$

Then we get

$$
\begin{aligned}
P(x)  &=E(x^2)+xO(x^2), \\
P(-x) &=E(x^2)-xO(x^2).
\end{aligned}
$$

Since $(-x)^2=x^2$, both of these need the exact same two smaller evaluations. The only difference is whether we add or subtract the odd part.

::: widget even-odd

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

So we get two points for the price of one. $E$ and $O$ are polynomials too, so we can do the same thing to them recursively. Yep, more divide and conquer.

### 1.4. Why are we using complex numbers?

For this to work all the way down, we need a set of points where:

- Every point $x$ has a corresponding point $-x$.
- Squaring the points merges each pair into a single point.
- The resulting set of points has the same property, so we can do it all over again.

Real numbers fail the last one. Squares of real numbers are never negative, so after one step we lose our pairs of opposites.

The **roots of unity** don't have this problem. The $N$-th roots of unity are the $N$ complex solutions to

$$
z^N=1.
$$

For example, the fourth roots of unity are $1,i,-1,-i$. Here's what happens when we square the eighth roots:

::: widget roots n=8

Eight points become four, then two, then one, and until we're down to one point they always come in opposite pairs.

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

If $N$ is a power of two, this holds at every level of the recursion.

### 1.5. The Fast Fourier Transform

Suppose $N$ is a power of two and our polynomial has at most $N$ coefficients (pad with zeros if needed). We want to evaluate it at all $N$ roots of unity.

We split the coefficients into even and odd indices, recursively evaluate those two smaller polynomials at the $N/2$-th roots of unity, then combine the results.

::: widget butterfly

For each $0\leq j<N/2$, let $E_j=E(\omega_{N/2}^j)$ and $O_j=O(\omega_{N/2}^j)$. The combine step is simply

$$
\begin{aligned}
y_j       &= E_j+\omega_N^j O_j, \\
y_{j+N/2} &= E_j-\omega_N^j O_j.
\end{aligned}
$$

We do this for $N/2$ pairs, so each level takes linear time. So the recurrence is

$$
T(N)=2T(N/2)+\Theta(N).
$$

By the Master Theorem (case 2),

$$
\boxed{T(N)=\Theta(N\log N).}
$$

Strictly speaking, the discrete Fourier transform (DFT) is the transformation itself, whilst FFT is a fast way of computing it.

To go in the other direction, the **inverse FFT** uses the same recursive structure with inverse roots of unity, followed by division by $N$.

### 1.6. Putting it all together

```mermaid
flowchart TB
  P[Coefficients of P] -->|FFT| VP[Values of P]
  Q[Coefficients of Q] -->|FFT| VQ[Values of Q]
  VP --> M((×))
  VQ --> M
  M --> VR[Values of R]
  VR -->|inverse FFT| R[Coefficients of R]
```

Each transform takes $O(N\log N)$ time and the multiplication in the middle takes $O(N)$.

One important detail is the size. If our two polynomials have degrees $p$ and $q$, their product can have degree $p+q$. So we choose the smallest power of two satisfying

$$
N\geq p+q+1
$$

and pad both coefficient arrays with zeros. Otherwise the higher-degree terms wrap around into the lower ones (more on this in section 9).

If $D$ bounds both degrees and $D\geq 2$, then $N=O(D)$, so polynomial multiplication takes

$$
\boxed{O(D\log D)}.
$$

This is my favourite part of FFT. We never sped up the high school method, we just changed how the polynomial is stored and the multiplication became easy.

## 2. Convolution

You might have heard of convolution from computer vision (it's the C in CNN). It turns out we've already been doing it.

Suppose we have two polynomials

$$
P(x)=\sum_{i=0}^{p}a_i x^i,
\qquad
Q(x)=\sum_{j=0}^{q}b_j x^j.
$$

When we multiply them, the exponents add:

$$
x^i\cdot x^j=x^{i+j}.
$$

If we write their product as $R(x)=\sum_{k=0}^{p+q}c_kx^k$, then

$$
\boxed{c_k=\sum_{i+j=k}a_i b_j.}
$$

This operation on the coefficient arrays is called **convolution**. Coefficients outside the original ranges count as zero.

::: widget poly-grid mode=symbols

So $c_k$ collects every pair of indices with $i+j=k$. This is why we care about polynomials: if we choose the exponents and coefficients well, the multiplication does the counting for us.

For any FFT problem, I try to answer four questions:

1. **Exponents:** What relationship do they encode? Values, positions, number of items picked?
2. **Coefficients:** What does each contribution represent? Frequencies, existence, matches, costs?
3. **Extraction:** Which coefficient actually answers my question?
4. **Size:** How large is my polynomial going to be?

Don't forget the last one. FFT won't help if the polynomial has degree $10^{18}$.

From here on, I'll use $[x^k]F(x)$ to mean the coefficient of $x^k$ in $F(x)$.

## 3. Example 1: Pairwise sums and differences

### 3.1. Pairwise sums

Suppose all elements of arrays $A$ and $B$ are integers between $0$ and $U$. For **every** possible target $k$, we want to know how many index pairs $(i,j)$ satisfy $A[i]+B[j]=k$. It's basically Two Sum, but for all targets at once.

We could go through all the pairs in $O(|A||B|)$ time. Instead, let's group equal values together.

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

We multiply the frequencies because if we have two occurrences of $v$ and three occurrences of $w$, there are $2\cdot3=6$ ways to pick such a pair.

**Worked example.** Let $A=[1,1,3]$ and $B=[0,2,3]$.

| Value | 0 | 1 | 2 | 3 |
| :--- | :---: | :---: | :---: | :---: |
| $f_A$ | 0 | 2 | 0 | 1 |
| $f_B$ | 1 | 0 | 1 | 1 |

Our polynomials are $P(x)=2x+x^3$ and $Q(x)=1+x^2+x^3$. Multiplying them gives

$$
P(x)Q(x)=2x+3x^3+2x^4+x^5+x^6.
$$

::: widget sumset mode=sum

The coefficient of $x^3$ is three, so there are three ways to make a sum of three. The pair $(1,2)$ counts twice because there are two 1s in $A$.

Building the arrays takes $O(|A|+|B|+U)$ time and multiplying them takes $O(U\log U)$ (for $U\geq 2$). After that, we can look up any target in $O(1)$.

$$
\boxed{O(|A|+|B|+U\log U)}
$$

**Bonus:** If you divide the frequencies by the total, you get probabilities. So the same trick gives you the full distribution of the sum of two dice, or of any two independent random variables that take whole number values.

[LeetCode 1865: Finding Pairs With a Certain Sum](https://leetcode.com/problems/finding-pairs-with-a-certain-sum/) asks the same counting question, but one of the arrays gets updated and the values are large, so a frequency map is better there. And for regular Two Sum, please just use a hash map.

### 3.2. Pairwise differences

Now suppose we want to count pairs satisfying $v-w=k$ instead.

We'd like to use $x^{-w}$, but an array can't have negative indices. So we shift all the exponents by $U$, which is the same as reversing the second frequency array.

| Exponent | 0 | 1 | 2 | 3 |
| :--- | :---: | :---: | :---: | :---: |
| Original $f_B$ | 1 | 0 | 1 | 1 |
| Reversed $f_B$ | 1 | 1 | 0 | 1 |

The value $w$ is now at exponent $U-w$. We keep $P$ the same, and define

$$
Q_{\mathrm{rev}}(x)=\sum_{w=0}^{U}f_B(w)x^{U-w}.
$$

Every pair now ends up at degree

$$
v+(U-w)=U+(v-w).
$$

Hence

$$
\boxed{\#\{(i,j):A[i]-B[j]=k\}
=[x^{U+k}]\bigl(PQ_{\mathrm{rev}}\bigr).}
$$

For our previous example, the difference counts are

::: widget sumset mode=difference

The complexity is the same as before. The thing to remember is that **reversing one polynomial turns sums into differences**, and we'll need it for the next few examples.

## 4. Example 2: Sequence alignment

Suppose we have a long sequence $T$ of length $n$ and a shorter pattern $P$ of length $m\leq n$. For every starting position $k$, we want the dot product:

$$
S(k)=\sum_{j=0}^{m-1}T[k+j]P[j].
$$

We could slide the pattern along and calculate each one separately, but that takes $O((n-m+1)m)$ time, which is quadratic again when $m$ is about half of $n$.

Consider $T=[2,1,3,4,2]$ and $P=[1,2,1]$.

::: widget slide mode=dot

Position $i$ in the text lines up with position $j$ in the pattern at shift $k$ when

$$
i=k+j\quad\Longleftrightarrow\quad i-j=k.
$$

Cool, that's a difference, so we already know what to do. Reverse the pattern and define

$$
\begin{aligned}
F(x)&=\sum_{i=0}^{n-1}T[i]x^i, \\
G(x)&=\sum_{j=0}^{m-1}P[j]x^{m-1-j}.
\end{aligned}
$$

A pair of positions ends up at degree $i+m-1-j$, which equals $m-1+k$ exactly when $i-j=k$. So

$$
\boxed{S(k)=[x^{m-1+k}](FG).}
$$

For our example, the coefficients are:

::: widget slide mode=dot overlap=all

We only look at degrees $m-1,\ldots,n-1$, where the pattern is fully inside the text. The rest are partial overlaps.

The product has degree at most $n+m-2=O(n)$, so we get all of the dot products in $O(n\log n)$ time. For a very short pattern the direct method may still be faster.

**Bonus:** Template matching in computer vision is a two-dimensional version of this. You slide a small image over a larger one and measure how similar they are. You can also find a known sound in a long recording this way, so I guess we ended up back at signal processing.

## 5. Example 3: Minimum Hamming distance

Suppose we have a binary text $T$ of length $n$ and a binary pattern $P$ of length $m\leq n$. We want to find the substring of length $m$ that's closest to the pattern.

We'll measure this with the **Hamming distance**, which is just the number of positions where two strings of the same length differ.

::: widget slide mode=hamming

So when do we get a mismatch?

| Text bit | Pattern bit | Contribution |
| :---: | :---: | :---: |
| 0 | 0 | 0 |
| 0 | 1 | 1 |
| 1 | 0 | 1 |
| 1 | 1 | 0 |

There are two ways: text 1 with pattern 0, or text 0 with pattern 1. We can count them separately and add them together.

Define four polynomials, which mark where the 1s and 0s are:

$$
\begin{aligned}
T_1(x)&=\sum_{i=0}^{n-1}T[i]x^i, &
T_0(x)&=\sum_{i=0}^{n-1}(1-T[i])x^i, \\
P_1(x)&=\sum_{j=0}^{m-1}P[j]x^{m-1-j}, &
P_0(x)&=\sum_{j=0}^{m-1}(1-P[j])x^{m-1-j}.
\end{aligned}
$$

The pattern is reversed for the same reason as before.

```mermaid
flowchart LR
  A["T₁ × P₀"] -->|text 1, pattern 0| S((+))
  B["T₀ × P₁"] -->|text 0, pattern 1| S
  S --> C[Total mismatches]
```

So we calculate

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

The smallest is zero, at shift 2. Make sure you only look at valid shifts, since a partial overlap can have a low count just because fewer characters are being compared.

**Why is this correct?** A pair $(i,j)$ contributes to $[x^{m-1+k}]C(x)$ exactly when

$$
i+m-1-j=m-1+k\quad\Longleftrightarrow\quad i=k+j.
$$

So the coefficient only counts positions that line up at shift $k$. Every mismatch is one of the two types and never both, so adding the two products gives the Hamming distance. Then we take the minimum over the valid shifts.

That's two convolutions and a linear scan, so $O(n\log n)$ in total.

**Doing it with one convolution.** Encode the bits as $-1$ and $+1$ instead. Matching bits multiply to $+1$ and mismatches to $-1$. If the resulting dot product is $S(k)$, then

$$
S(k)=(m-H(k))-H(k)=m-2H(k),
\qquad
\boxed{H(k)=\frac{m-S(k)}{2}.}
$$

So it's worth thinking about what the coefficients should be before you start coding.

**Bonus:** [LeetCode 28: Find the Index of the First Occurrence in a String](https://leetcode.com/problems/find-the-index-of-the-first-occurrence-in-a-string/) is the special case where the Hamming distance is zero. KMP does that in linear time, but it doesn't tell you the distance at every shift.

## 6. Example 4: Wildcard matching

Now suppose the pattern can contain a wildcard `?`, which matches any one character.

::: widget slide mode=wildcard

For binary strings, we can reuse the previous example and give wildcards a coefficient of zero in both $P_0$ and $P_1$, so they never count as a mismatch.

For a larger alphabet, there's a neat trick so we don't need a separate convolution for every character. Give each character a different positive integer, and give the wildcard zero. Then we want a function that is zero for a match and positive for a mismatch, such as

$$
g(a,b)=ab(a-b)^2.
$$

| Condition | Value of $g(a,b)$ |
| :--- | :---: |
| $a=b$ | 0 |
| $a=0$ (wildcard) | 0 |
| $b=0$ (wildcard) | 0 |
| $a,b>0$ and $a\neq b$ | $>0$ |

It's important that this is never negative, otherwise two mismatches could cancel each other out.

Now expand:

$$
\boxed{g(a,b)=a^3b-2a^2b^2+ab^3.}
$$

Each term is something from the text times something from the pattern, so each term is a convolution!

Define

$$
F_r(x)=\sum_{i=0}^{n-1}T[i]^r x^i,
\qquad
G_r(x)=\sum_{j=0}^{m-1}P[j]^r x^{m-1-j}.
$$

The total score is then

$$
\boxed{C(x)=F_3(x)G_1(x)-2F_2(x)G_2(x)+F_1(x)G_3(x).}
$$

At shift $k$, the coefficient at degree $m-1+k$ is the sum of $g$ over all aligned characters. The pattern matches there if and only if that coefficient is zero.

That's three convolutions, so $O(n\log n)$ regardless of the alphabet size. Note that the score isn't the number of mismatches. It only tells you whether there are any.

## 7. Example 5: Counting combinations

So far it's been about pairs of things. We can also use polynomials to combine several choices.

Suppose we have

1. two red horses,
2. three blue horses,
3. and one green horse.

Horses of the same colour are identical. How many different ways can we choose exactly three horses? (Horses because I don't care about balls.)

For each colour, write down a polynomial for all the allowed choices:

$$
\begin{aligned}
R(x)&=1+x+x^2, \\
B(x)&=1+x+x^2+x^3, \\
G(x)&=1+x.
\end{aligned}
$$

For instance, the $x^2$ in $R$ means choosing two red horses. Its coefficient is one because there's only one way to do that.

When we multiply these, we pick one term from each and add the exponents. The coefficients count how many choices give the same total.

::: widget choices

The full product is

$$
R(x)B(x)G(x)=1+3x+5x^2+6x^3+5x^4+3x^5+x^6.
$$

So the answer is $[x^3](RBG)=6$.

In general, suppose there are $c$ colours, colour $i$ has $H_i$ horses, and we want exactly $k$ horses. Define

$$
P_i(x)=\sum_{j=0}^{\min(H_i,k)}x^j.
$$

The answer is

$$
\boxed{[x^k]\prod_{i=1}^{c}P_i(x).}
$$

After every multiplication we can throw away the terms above degree $k$, since exponents only go up and those terms can never come back down to $k$. Doing this one colour at a time with FFT takes $O(ck\log(k+1))$ for $k\geq 1$.

FFT isn't actually the best algorithm for this one, since a sliding-window DP does it in $O(ck)$. It's still a good example of the general idea: adding terms means "or", and multiplying polynomials means "and".

## 8. Example 6: Circular alignment

What if the text wraps around? Suppose we want to compare two sequences of length $n$ under every possible circular shift.

We don't need anything clever here, we can just write one of the sequences twice.

::: widget slide mode=circular

Every rotation is now an ordinary substring, starting at one of the indices $0,\ldots,n-1$. So we can run the alignment or Hamming distance algorithm from before on the doubled text. The coefficient we want for rotation $k$ is still

$$
[x^{n-1+k}]C(x),\qquad 0\leq k<n,
$$

where $C$ is the polynomial for whichever score we're using. Doubling the text doesn't change the complexity, so this is still $O(n\log n)$.

## 9. Things to watch out for

### The degree matters, not the number of elements

In the pairwise sum example, the polynomials have degree up to $U$, no matter how long the arrays are. If you only have a few hundred elements but their values go into the billions, FFT is a terrible idea.

Coordinate compression doesn't fix this, because it doesn't preserve sums. If you map $[1,3,100]$ to $[0,1,2]$, then $1+100$ and $3+3$ both turn into a sum of 2.

If the values are all large but close together, you can subtract a constant from everything and add it back at the end.

### Padding isn't optional

Without enough padding, terms with an exponent of $N$ or more wrap around modulo $N$. With length $N=4$, the term $x^3\cdot x^2=x^5$ comes back as $x^1$, because $5 \bmod 4=1$. With $N=8$ it stays where it belongs. The same thing happens to our very first example:

::: widget wrap

So always use a power of two with $N\geq p+q+1$.

### Floating-point precision and NTT

The complex roots are stored as floating-point numbers, so a $6$ might come back as $5.9999999998$. Rounding fixes this as long as the error is less than $1/2$, which can fail when the coefficients get really large.

If you need exact answers, there's a version called the **Number Theoretic Transform (NTT)** that works modulo a prime $p$ instead of with complex numbers. It needs an $N$-th root of unity modulo $p$, so $N$ has to divide $p-1$.

That's why you'll often see $998244353=119\cdot2^{23}+1$, which works for any power of two up to $2^{23}$. You can't just swap in $10^9+7$, since $10^9+6$ is only divisible by 2 once.

### Sometimes the simple way is better

FFT has a bigger constant than two nested loops. For small inputs, sparse data, arrays that keep changing or a single query, a simpler algorithm is probably the better choice.

## 10. What to look for in an FFT problem

Here's a summary of all the examples.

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

And if you're in COMP3821, the correctness proofs usually look like this:

1. Define what each exponent and coefficient represents.
2. Consider a particular output coefficient.
3. Show that a pair of terms contributes to that coefficient if and only if the required relationship holds.
4. Show that it contributes the correct amount and nothing is counted twice.
5. Work out the degrees, the number of convolutions and the cost of everything else.

The third step is probably the most important. Most of these problems come down to making the thing you want look like $i+j=k$.

## Conclusion

Going from quadratic to $O(n\log n)$ is nice, but what I found most interesting is how many problems turn out to be polynomial multiplication. Counting combinations, matching strings and finding the distribution of a sum all rely on the same simple identity:

$$
x^a\cdot x^b=x^{a+b}.
$$

Honestly, writing this felt like the missing piece from my HSC, where I kept wondering why polynomials and complex numbers popped up and why roots of unity mattered.

I don't think this is the last time I'll see FFT, and I might jump into building something using it given how much time I've sunk into this.

## Further reading

- [Top Ten Algorithms](https://www.andrew.cmu.edu/course/15-355/misc/Top%20Ten%20Algorithms.html) (Carnegie Mellon University)
- [Fast Fourier Transform on CP-Algorithms](https://cp-algorithms.com/algebra/fft.html) (implementations, NTT and applications)
- [LeetCode 1865: Finding Pairs With a Certain Sum](https://leetcode.com/problems/finding-pairs-with-a-certain-sum/)
