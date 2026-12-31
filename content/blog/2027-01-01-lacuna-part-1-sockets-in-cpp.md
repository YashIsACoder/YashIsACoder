---
title: "LACUNA Part 1: Sockets in C++"
date: 2027-01-01
tags: [c++, networking]
summary: Sending and receiving UDP packets in C++, starting from the C functions underneath
---

## Motivation

LACUNA is a market data feed handler I'm building in C++. An exchange sends out a message every time an order is added, cancelled or traded, and a feed handler listens to those messages and keeps its own copy of the order book. I'm basing mine on the ASX feed, which arrives over UDP.

Before it can do anything with an order, it has to receive a packet. I've done something similar in COMP3331, but that was in Python, where opening a socket and reading from it takes about three lines. In C++ you call the operating system's C functions directly, so a lot of what Python hides is now yours to deal with.

This post goes through a small UDP receiver and sender, using the first version of LACUNA's code. The first half is mostly networking. The second half is about where C++ makes this nicer than plain C.

## UDP or TCP?

There are two main ways to send data between programs over a network.

**TCP** sets up a connection first and gives you a continuous stream of bytes. If something gets lost on the way, it's resent, and everything after it waits so that the bytes stay in order.

**UDP** sends separate packets, called datagrams. There's no connection, and nothing is resent. A packet can go missing, turn up twice or arrive out of order, and it's up to your program to notice.

TCP sounds like the obvious choice, but exchanges usually send live market data over UDP. One packet can go to many receivers at once (this is called multicast), and if one gets lost, the newer prices behind it don't have to wait.

We won't touch multicast yet. Both programs here run on the same machine.

## What is a socket?

A socket is what the operating system gives your program so it can send and receive over the network. The kernel does the actual work and keeps a queue of packets that have arrived. Your program asks for things using a handful of functions:

| Function | What it does |
| --- | --- |
| `socket()` | Creates a socket |
| `bind()` | Gives it an address and port |
| `recvfrom()` | Waits for a packet and copies it into your buffer |
| `sendto()` | Sends a packet to an address |
| `close()` | Closes the socket |

Here's the order they get called in:

```mermaid
sequenceDiagram
  participant S as Sender
  participant K as Kernel
  participant R as Receiver
  R->>K: socket, bind
  R->>K: recvfrom
  Note over R: asleep
  S->>K: socket
  S->>K: sendto
  K-->>S: 5
  K-->>R: "hello", 5
```

These are C functions from POSIX, which both Linux and macOS support. C++ has no networking in its standard library as of C++23, so unless you bring in something like Boost.Asio, this is what you use.

## Opening a socket

```cpp
int server_fd = socket(AF_INET, SOCK_DGRAM, 0);
if (server_fd < 0) {
  perror("socket");
  return 1;
}
```

`AF_INET` means IPv4 and `SOCK_DGRAM` means UDP. I first wrote `SOCK_STREAM`, which is TCP. It compiles and runs without complaint, so it's an easy one to miss.

What you get back is a **file descriptor**, which is just an integer that the kernel uses to look up your socket. Mine was 3, because 0, 1 and 2 are already used for standard input, output and error.

C functions can't throw exceptions, so they return -1 when something goes wrong and put the reason in a global called `errno`. `perror` prints it in words. You'll see this same check after every call.

## Binding to a port

An IP address gets a packet to the right machine, and a port gets it to the right socket on that machine. The receiver has to pick a port so that senders know where to aim.

```cpp
sockaddr_in address{};
address.sin_family = AF_INET;
address.sin_port = htons(9000);
address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

int result = bind(server_fd, reinterpret_cast<sockaddr *>(&address),
                  sizeof(address));
if (result == -1) {
  perror("bind");
  close(server_fd);
  return 1;
}
```

`INADDR_LOOPBACK` is 127.0.0.1, which always means "this computer". Packets sent there never leave your machine, so it's handy for testing.

The `reinterpret_cast` is there because `bind` works with several kinds of address (IPv4, IPv6 and others). C has no overloading or templates, so it takes a pointer to a generic `sockaddr` and you cast yours to match.

Only one socket can have the port. If you start a second receiver whilst the first is running, `bind` fails:

::: widget same-port

## Byte order

What's `htons` doing in there?

The number 9000 is `2328` in hex, so it takes up two bytes, `23` and `28`. Most machines are little-endian and store the `28` first. Network protocols are big-endian and expect the `23` first. `htons` ("host to network short") converts a 16-bit number from your machine's order to the network's, and `htonl` does the same for 32 bits.

::: widget byteorder

If you forget it, you bind to port 10275. That's a valid port, so `bind` succeeds and your receiver sits there waiting for packets that are going to 9000.

Every number inside a packet has this problem too, so it'll come up again when we start decoding real messages.

## Receiving a packet

```cpp
std::array<std::byte, 2048> buffer{};
sockaddr_in sender{};

while (true) {
  socklen_t sender_len = sizeof(sender);

  ssize_t n = recvfrom(server_fd, buffer.data(), buffer.size(), 0,
                       reinterpret_cast<sockaddr *>(&sender), &sender_len);
  if (n == -1) {
    perror("recvfrom");
    close(server_fd);
    return 1;
  }

  std::cout << "size: " << n << std::endl;

  std::cout << std::hex;
  for (ssize_t i{}; i < n; ++i) {
    std::cout << ' ' << std::to_integer<int>(buffer[i]);
  }
  std::cout << std::dec << std::endl;
}
```

`recvfrom` is a **blocking** call. If no packet is waiting, the kernel puts your program to sleep and wakes it up when one arrives. It then copies the packet into `buffer`, fills in `sender` with where it came from, and returns the number of bytes.

Each call gives you one whole packet. If the packet is bigger than the buffer, the extra bytes are thrown away. Ethernet packets normally carry up to 1500 bytes, so 2048 is enough here.

It's important that the loop stops at `n` and not at the end of the buffer. The buffer gets reused, so whatever is past `n` is left over from an earlier packet. Try receiving "hello" and then "hi", and print up to `buffer.size()`:

::: widget leftovers

The buffer itself is a small improvement on C. A C array turns into a plain pointer when you pass it to a function and forgets its size, whilst `std::array` keeps it. `std::byte` is there because this is raw data, and it stops you from accidentally doing arithmetic on it or printing it as text. That's why the loop needs `std::to_integer`.

## Sending a packet

The sender opens a socket in the same way, then fills in a `sockaddr_in` with where the packet should go.

```cpp
std::string_view message = "hello";

ssize_t result =
    sendto(client_fd, message.data(), message.size(), 0,
           reinterpret_cast<sockaddr *>(&destination), sizeof(destination));
if (result == -1) {
  perror("sendto");
  return 1;
}
```

It doesn't call `bind`, because nobody needs to know its port in advance. The kernel picks a free one when it sends.

Here's what happens when the receiver is running and we send it "hello" three times:

::: widget trip

What happens if the receiver isn't running? `sendto` still succeeds. It only tells you that the kernel accepted the packet, and says nothing about whether anyone got it.

::: widget journey

This matters a lot for market data. If a packet with a cancelled order goes missing, your order book still has that order in it, and there's no error to tell you. Dealing with that is what the rest of LACUNA is about (a lacuna is a gap or missing piece).

## Closing the socket

Look at the `sendto` check again. It returns without closing the socket. That was a real mistake in my first version.

You get away with it in a program that exits straight after, because the kernel closes everything for you. A feed handler runs all day, and each process can only have so many descriptors open. Here's a loop that calls a function with this mistake, and then the same loop with the fix we're about to write:

::: widget leak

In C, you need a `close` on every path out of the function, and you have to remember it each time you add a new one.

## RAII

C++ has destructors, which run automatically when an object goes out of scope. So we can put the file descriptor in a class and let the destructor close it. This is called **RAII** (Resource Acquisition Is Initialisation), and it's the same idea behind `std::vector` freeing its memory and `std::lock_guard` releasing its lock.

```cpp
class Socket {
public:
  Socket() {
    fd_ = ::socket(AF_INET, SOCK_DGRAM, 0);
    if (fd_ == -1) {
      throw std::system_error(errno, std::generic_category(), "socket");
    }
  }

  ~Socket() {
    if (fd_ != -1) {
      close(fd_);
    }
  }

  // Lets the old C functions use the number.
  int fd() const noexcept { return fd_; }

private:
  int fd_{-1};
};
```

Now every way out of the function closes the socket, including an exception thrown halfway through:

::: widget exits

The object only holds an `int`, so it takes up no more room than the file descriptor did on its own.

One thing to watch for is that you shouldn't call `close` yourself anymore. I left a `close(socket.fd())` in the receiver after switching it over, which meant the same number got closed twice.

## Copying and moving

The class above has a problem. C++ gives it a copy constructor by default, and copying a `Socket` just copies the number. Both objects then think they own socket 3, and both will close it.

The second `close` might only fail. But the kernel reuses descriptors, so by then 3 could be a different socket that you've just opened, and you'd be closing that one.

A socket should have one owner, so we delete the copies:

```cpp
Socket(const Socket &) = delete;
Socket &operator=(const Socket &) = delete;
```

Trying to copy one is now a compile error. In C this would've been a comment asking people to be careful.

We might still want to hand a socket over, say to return it from a function. That's what **move semantics** are for. The new object takes the number, and the old one is left with -1 so its destructor does nothing.

```cpp
Socket(Socket &&other) noexcept : fd_(std::exchange(other.fd_, -1)) {}
```

`std::exchange` sets `other.fd_` to -1 and returns what it used to be.

Move assignment is harder, because the object on the left might already have a socket open. This was my first attempt:

```cpp
Socket &operator=(Socket &&other) noexcept {
  if (this == &other)
    return *this;
  if (fd_ == -1) {
    close(fd_);
  }
  std::exchange(other.fd_, -1);
  return *this;
}
```

There are two bugs in it. You can step through `a = std::move(b)` to see what they do:

::: widget moveassign

The `if` is the wrong way around, so the old socket never gets closed. And I ignored what `std::exchange` returned, so the new socket is lost. The body should be:

```cpp
if (fd_ != -1) {
  close(fd_);
}
fd_ = std::exchange(other.fd_, -1);
return *this;
```

## Exceptions instead of return codes

The constructor throws if the socket can't be opened. A constructor has no return value, so it can't give you a -1 to check, and throwing means you never end up holding a `Socket` that doesn't work.

`std::system_error` takes the `errno` value and a label, and its `what()` gives you the same kind of message as `perror`.

Something has to catch it. My first try put only the socket inside the `try`:

```cpp
try {
  Socket socket;
} catch (const std::system_error &e) {
  std::cerr << e.what() << '\n';
  return 1;
}
```

The socket goes out of scope at the end of the `try`, so it's closed before you can use it. I ended up moving the whole program into a `run()` function:

```cpp
int main() {
  try {
    return run();
  } catch (const std::system_error &e) {
    std::cerr << e.what() << '\n';
    return 1;
  }
}
```

## C and C++ side by side

The networking is all C. This is what changed around it:

| | C | C++ |
| --- | --- | --- |
| Closing the socket | `close` on every path | Destructor |
| Two owners by accident | Compiles, and closes twice | Won't compile |
| Handing a socket over | Copy the `int` and be careful | Move it |
| Failing to open | Check for -1 | Exception |
| Buffer | Array and a separate size | `std::array` knows its size |

If I had to pick one, it'd be the destructor. The other rows are mostly there to make sure it runs exactly once per socket.

## What's next

So far we can send "hello" to ourselves. Real packets from an exchange have a header and several messages packed together, so part 2 will be about decoding those. After that we can start working out when one has gone missing.

## References

- [recvfrom(2)](https://man7.org/linux/man-pages/man2/recvfrom.2.html) and [udp(7)](https://man7.org/linux/man-pages/man7/udp.7.html), Linux manual pages
- [cppreference: RAII](https://en.cppreference.com/w/cpp/language/raii)
- [cppreference: std::exchange](https://en.cppreference.com/w/cpp/utility/exchange)
- [ASX Trade ITCH specification](https://www.asxonline.com/content/dam/asxonline/public/documents/asx-trade-refresh-manuals/asx-trade-itch-message-specification.pdf)
