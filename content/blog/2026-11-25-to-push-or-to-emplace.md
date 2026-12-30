---
title: To Push or to Emplace
date: 2026-11-30
tags: [c++]
summary: Two methods that look identical but do slightly different things
---

## Motivation

Whilst doing leetcode problems as a productive distraction from COMP3821, I always go for

```cpp
res.push_back(..)
```

which is basically a given for any problem. However, I kept noticing that some people's solutions would use this instead

```cpp
res.emplace_back(..)
```

which is longer and less natural to think about (have you ever heard someone talk about emplacing something?).

Leetcode is probably the worst place to be learning about C++ internals, and swapping one for the other won't get your O(n!) solution passing. It still got me curious though, since the committee wouldn't have bothered adding it to the STL if the two were the same.

Before we get into what `emplace_back` does, it's worth understanding what we've been doing all this time with `push_back`.

## What are we actually pushing back?

Consider the following snippet:

```cpp
std::vector<int> res;

res.push_back(42);
res.emplace_back(42);
```

Both of these do essentially the same thing for an integer. To see a difference we need an actual object.

```cpp
struct Student {
    std::string name;
    int wam;

    Student(std::string name, int wam)
        : name(std::move(name)), wam(wam) {}
};
```

Now suppose we want to fill a vector of students:

```cpp
std::vector<Student> students;

students.push_back(Student("Juno", 99));
students.emplace_back("Yash", 58);
```

In the first case we construct a `Student` ourselves and pass it into the vector. In the second case we never pass in a `Student` at all, just the arguments needed to construct one.

So how does the vector know what to do with these arguments, and where exactly is Yash being constructed?

## Construction, destruction and all that fun stuff

To see the difference, let's have our `Student` print something whenever it gets constructed, copied, moved or destroyed.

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

Then we add one student each way.

```cpp
std::vector<Student> students;
students.reserve(2);

std::cout << "push_back:\n";
students.push_back(Student("Juno", 99));

std::cout << "\nemplace_back:\n";
students.emplace_back("Yash", 58);
```

This gives us the following output (before the vector itself goes out of scope):

```
push_back:
Constructed
Moved
Destroyed

emplace_back:
Constructed
```

With `push_back`, three things happen for Juno:

1. A temporary `Student` is constructed.
2. A second `Student` is move-constructed from it, inside the vector's memory.
3. The temporary is destroyed.

With `emplace_back`, Yash is **constructed directly** in the vector's memory. There is no temporary, so there's nothing to move or destroy.

Hence the name *emplace*: it literally means to put something into place.

## How does it actually do this?

`emplace_back` came in with C++11, and it relies on a couple of other features from the same release.

The signatures for `push_back` look something like this:

```cpp
void push_back(const T& value);
void push_back(T&& value);
```

The first copies an existing object into our vector whilst the second moves from one. Either way, we're dealing with an object of type `T`.

Now here's `emplace_back` (as of C++11):

```cpp
template <typename... Args>
void emplace_back(Args&&... args);
```

It's a bit more intimidating, but there are only two ideas in it.

**Variadic templates** let a function take any number of arguments, of any types. The vector needs this because it can't know in advance what the constructor of your class looks like. Ours takes a name and a WAM, another might take five things.

**Perfect forwarding** is what the `&&` is for. In this context it's called a forwarding reference, and it remembers whether each argument was an lvalue or an rvalue. That way it can be passed on to the constructor exactly as you gave it, so a temporary string still gets moved rather than copied.

A heavily simplified `emplace_back` might look like this:

```cpp
template <typename... Args>
void emplace_back(Args&&... args) {
    // Assume we have enough allocated memory.

    new (data_ + size_) T(std::forward<Args>(args)...);
    ++size_;
}
```

If you're wondering why there are brackets after `new`, this is called placement new. The usual `new` gets some memory and constructs an object in it. Placement new only does the second part, at an address you give it.

Our vector already has the memory (assuming there's enough capacity), so we might as well construct the object there to begin with. That's basically the whole idea behind `emplace_back`.

## Is emplace_back strictly better?

Not really, so don't go and find-and-replace your whole codebase just yet. Consider the following:

```cpp
Student Juno("Juno", 99);

students.push_back(Juno);
students.emplace_back(Juno);
```

Both of these call the copy constructor. Similarly,

```cpp
students.push_back(std::move(Juno));
students.emplace_back(std::move(Juno));
```

both of these call the move constructor (taking each line on its own).

So `emplace_back` only saves us the temporary object *if* we give it the arguments to construct one. Something like

```cpp
students.emplace_back(Student("Juno", 99));
```

defeats the purpose, since we've constructed the temporary ourselves anyway.

There's also a catch with explicit constructors:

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

The `explicit` keyword stops an integer from being quietly converted into a `Money` object. `emplace_back` calls the constructor directly, so it's allowed.

Whilst this is useful, it also means `emplace_back` can compile a mistake that `push_back` would have caught.

## What about time complexity?

Just so this counts towards my COMP3821 revision: both are amortised O(1), assuming a single element is cheap to construct and move. Both can also take O(n) when the vector runs out of room and has to move everything into a bigger block of memory.

That's why I had this line in the experiment earlier:

```cpp
students.reserve(2);
```

Without it, we may have seen some extra moves as the vector grew, and it'd be harder to tell which ones came from `push_back`.

`emplace_back` can save a move for the new element, but it does nothing about the vector resizing. If you know how large your vector is going to be, calling `reserve()` is probably a more useful optimisation than this whole topic.

## So which one should I use?

My rule of thumb is:

- If I already have an object, I'll use `push_back`.
- If I have the arguments needed to construct an object, I'll consider `emplace_back`.
- If I'm dealing with primitive types, I'll probably just use whichever one comes to mind first, ceebs.

If every nanosecond matters, benchmark it. Depending on the object and the compiler, the difference could be negligible.

What I liked about this is how much you end up learning from two lines that look the same: object lifetimes, move semantics, variadic templates and perfect forwarding.

Anyways, back to revision.

## References
- [cppreference: emplace_back](https://en.cppreference.com/w/cpp/container/vector/emplace_back)
- [cppreference: push_back](https://en.cppreference.com/w/cpp/container/vector/push_back)
