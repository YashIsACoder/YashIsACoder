---
title: To Push or to Emplace
date: 2026-11-25
tags: [c++]
summary: Two seemingly identical methods but serve different purposes
draft: true
---

## Motivation

Whilst doing some leetcode problems to kill time, and as a productive distraction from COMP3821, I always go for 

```cpp
res.push_back(..)
```

which is basically a given for any problem. However I tended to notice a lot of difference in leetcode solutions as some coders would opt to use the more arcane

```cpp
res.emplace_back(..)
```

which as you'll agree with me has more words and is less natural to think about (Have you ever heard someone talk about emplacing somthing? I doubt so).

Now to be fair, this is *leetcode we're talking about*, probably the worst place to be inquiring/pondering about style let alone langauge paradigms and internals: especially for something as grand as C++, however it still got me curious since if the difference was so trivial, the smart people in the committee would not have bothered adding it to the STL.

If you're wondering which one to use for leetcode, I don't think this change is going to get your O(n!) solution passing anytime soon but it's worth a try (*or just chuck it into chatGPT like everyone else*).

Now before we get into what `emplace_back` actually does, I think it's worth understanding what we've been doing all this time with `push_back`.

## What are we actually pushing back?

Consider the following snippet:

```cpp
std::vector<int> res;

res.push_back(42);
res.emplace_back(42);
```

Both of these do essentially the same thing, and any performance difference here is probably more reflective of your compiler than your newfound expertise in C++.

However, C++ isn't particularly interesting when all we're doing is throwing integers around. So let's introduce an object.

```cpp
struct Student {
    std::string name;
    int wam;

    Student(std::string name, int wam)
        : name(std::move(name)), wam(wam) {}
};
```

Now suppose we wanted to populate a vector of students:

```cpp
std::vector<Student> students;

students.push_back(Student("Juno", 99));
students.emplace_back("Yash", 58);
```

Notice something interesting here?

In the first case we're explicitly constructing a `Student` object and subsequently passing it into our vector, whereas in the second case we're not even passing in a `Student` object.

We're just passing in the arguments that would be needed to construct one.

How does the vector know what to do with these arguments? And more importantly, where exactly is Alice being constructed?

## Construction, destruction and all that fun stuff

To understand the difference, let's make our `Student` class a little more obnoxious by having it announce whenever something happens to it.

```cpp
struct Student {
    std::string name;
    int wam;

    Student(std::string name, int wam)
        : name(std::move(name)), wam(wam) {
        std::cout << "Constructed\n";
    }

    Student(const Student& other)
        : name(other.name), wam(other.wam) {
        std::cout << "Copied\n";
    }

    Student(Student&& other) noexcept
        : name(std::move(other.name)), wam(other.wam) {
        std::cout << "Moved\n";
    }

    ~Student() {
        std::cout << "Destroyed\n";
    }
};
```

Let's now run our little experiment.

```cpp
std::vector<Student> students;
students.reserve(2);

std::cout << "push_back:\n";
students.push_back(Student("The Other Candidate", 99));

std::cout << "\nemplace_back:\n";
students.emplace_back("Yash", 58);
```

This gives us the following output (before the vector itself goes out of scope).

```
push_back:
Constructed
Moved
Destroyed

emplace_back:
Constructed
```

"The Other Candidate" has seemingly gone through an entire life cycle before Yash has been constructed.

What's happening here is actually quite simple.

When we call `push_back`, we first construct a temporary `Student` object, move-construct another `Student` object within the memory allocated to our vector, and subsequently destroy the temporary object.

With `emplace_back`, we **construct the object directly** within the memory allocated to our vector.

There is no intermediate `Student` object to speak of and consequently no need to move or destroy one.

Hence the term *emplace*, which according to its rather literal meaning is to put something into place *(which I guess isn't that arcane then)*.

## How does it actually do this?

Now this is where things get a little more interesting, and where we start to appreciate why `emplace_back` came about alongside some of the other features in C++11.

If we look at the function signatures for `push_back`, we see something along the lines of:

```cpp
void push_back(const T& value);
void push_back(T&& value);
```

The former allows us to copy an existing object into our vector whilst the latter allows us to move from one.

In either case, we're dealing with an object of type `T`.

Now let's look at the signature for `emplace_back` (as of C++11).

```cpp
template <typename... Args>
void emplace_back(Args&&... args);
```

Quite a bit more intimidating for something that supposedly just adds an element to the end of a vector.

There are two rather interesting concepts working here:

- Variadic templates
- Perfect forwarding

Variadic templates essentially allow our function to **accept an arbitrary number of arguments of potentially different types**.

This is particularly useful given that our vector has no prior knowledge of how many arguments the constructor of some arbitrary class might require.

One student might require a name and a WAM, another might require their degree, age, and an explanation as to why they've decided to pursue computer science in the current job market (no really, why?).

As for the rather suspicious `&&`, in this context we're dealing with what are known as forwarding references.

Without going too much into the rabbit hole that is value categories in C++, these allow us to preserve whether the arguments passed into our function were lvalues or rvalues when we subsequently forward them.

A heavily simplified implementation of `emplace_back` might look something like this:

```cpp
template <typename... Args>
void emplace_back(Args&&... args) {
    // Assume we have enough allocated memory.

    new (data_ + size_) T(std::forward<Args>(args)...);
    ++size_;
}
```

Now if you're wondering why there are brackets after `new`, this is what's known as placement new.

Unlike our conventional `new`, which would obtain memory and construct an object within it, placement new allows us to construct an object at an already specified memory location.

Our vector already has memory allocated to it (assuming we have sufficient capacity), so why bother constructing an object elsewhere just to move it into this memory?

We might as well construct it there to begin with.

And that, for the most part, is the idea behind `emplace_back`.

## Is emplace_back strictly better?

At this point you might be tempted to do a global find and replace across their entire codebase and drop a new bullet point down in your CV.

Unfortunately, things aren't quite that simple.

Consider the following:

```cpp
Student bob("Bob", 99);

students.push_back(bob);
students.emplace_back(bob);
```

In both cases we're invoking the copy constructor.

Similarly,

```cpp
students.push_back(std::move(bob));
students.emplace_back(std::move(bob));
```

In both cases we're invoking the move constructor (considering each line independently).

`emplace_back` doesn't magically eliminate copies or moves. It eliminates the need for an intermediate object *if* we give it the arguments to construct that object in the first place.

In fact, something like

```cpp
students.emplace_back(Student("Bob", 99));
```

rather defeats the purpose of using `emplace_back` to avoid a move, since we've gone ahead and constructed the temporary object ourselves anyway.

There is also an interesting caveat pertaining to explicit constructors.

Consider:

```cpp
struct Money {
    int dollars;

    explicit Money(int dollars)
        : dollars(dollars) {}
};

std::vector<Money> wallet;

wallet.push_back(100);    // Compilation error
wallet.emplace_back(100); // Perfectly valid
```

The `explicit` keyword prevents an integer from being implicitly converted into a `Money` object.

However, since `emplace_back` is forwarding the arguments to the constructor directly, we're allowed to invoke this explicit constructor.

Whilst this is useful, it also means that `emplace_back` may happily compile something that `push_back` would have otherwise brought to attention.

## What about time complexity?

Just so this counts to my COMP3821 revision, I feel somewhat obliged to talk about the asymptotic complexity of these operations.

Both `push_back` and `emplace_back` have amortised O(1) complexity with respect to the number of elements in the vector, assuming constant-cost element operations.

Both can also take O(n) time in the event that our vector needs to reallocate its underlying memory and relocate its existing elements.

You may have noticed that earlier in our experiment I used

```cpp
students.reserve(2);
```

This was quite deliberate.

Had we not reserved enough memory beforehand, we may have seen some additional calls to our move constructor as the vector grew, which would have rather muddied our experiment.

`emplace_back` saves us from potentially unnecessary construction and movement of the newly inserted object. It does not save us from the mechanics of a dynamically resizing array.

In fact, if you know how large your vector is going to be beforehand, calling `reserve()` may well be a more worthwhile optimisation than this whole topic.

## So which one should I use?

I think a fairly sensible rule of thumb is:

- If I already have an object, I'll use `push_back`.
- If I have the arguments needed to construct an object, I'll consider `emplace_back`.
- If I'm dealing with primitive types, I'll probably just use whichever one comes to mind first, ceebs.

Of course, if we're working on something where every nanosecond matters, we ought to be benchmarking rather than debating about which function is faster.

What I find particularly fascinating about this whole thing isn't necessarily the performance improvement (which, depending on the object and compiler, could be rather negligible). It's the fact that two seemingly interchangeable lines of code open up a discussion about object lifetimes, memory allocation, move semantics, variadic templates and perfect forwarding.

All of this from trying to put something at the end of an array.

Anyways, back to revision.

## References
- [ cppref's emplace back]([https://](https://cppreference.com/cpp/container/vector/emplace_back))
- [cppref's push back]([https://](https://en.cppreference.com/cpp/container/vector/push_back))
