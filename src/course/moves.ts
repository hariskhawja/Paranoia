import { question as q, type Lesson } from "./model";

export const moves: Lesson[] = [
  {
    id: "move",
    title: "Move semantics & ownership",
    minutes: 8,
    summary:
      "Trace value categories and transfer a resource without copying it.",
    concept:
      "Python assignment normally binds another name to the same object. In C++, a by-value parameter is a separate object. Passing a unique_ptr by value requires a transfer of its exclusive ownership. An lvalue refers to an object with a stable identity. An xvalue is an expression that lets an overload treat an existing object as expendable.",
    example: `void consume(std::unique_ptr<int> p);

auto order = std::make_unique<int>(42);
consume(std::move(order));
// order is now empty`,
    mechanism:
      "std::move is a cast to an rvalue reference. The selected constructor actually transfers the pointer. A named rvalue reference is itself an lvalue expression. Moving from const typically selects a copy if available because ordinary move constructors need a mutable source. A moved-from standard container is generally valid with unspecified value. unique_ptr specifically promises an empty source after transfer to a distinct object.",
    experiment:
      "Write overloads taking int& and int&&. Pass a named int&& variable to each, with and without std::move, and predict the overload selected.",
    quiz: [
      q(
        "What happens in std::move(p) alone?",
        [
          "The resource is freed",
          "The expression becomes an xvalue for an object p",
          "The object is copied",
          "The source becomes null",
        ],
        1,
        "It changes overload resolution. No resource transfer happens until another operation uses it.",
      ),
      q(
        "Inside void f(T&& x), the expression x is…",
        ["an lvalue", "an xvalue", "a prvalue", "always const"],
        0,
        "A named variable used as an expression is an lvalue here.",
      ),
      q(
        "After moving a vector into a distinct vector, what is portable?",
        [
          "Its capacity is zero",
          "It cannot be destroyed",
          "It has no elements",
          "It is valid but its value is generally unspecified",
        ],
        3,
        "You may clear or assign it. Check preconditions before indexing.",
      ),
    ],
    drill: {
      title: "Drain an ownership slot",
      task: "Move the unique_ptr out of slot and return it. Leave slot empty. Preserve the address of the owned int and handle an empty slot.",
      starter: `#include <memory>
#include <utility>

using Order = std::unique_ptr<int>;

Order take(Order& slot) {
    return nullptr;
}`,
      solution: `#include <memory>
#include <utility>

using Order = std::unique_ptr<int>;

Order take(Order& slot) {
    return std::move(slot);
}`,
      hint: "slot is an lvalue reference to an existing pointer. An explicit cast can select the move constructor.",
      setup: `    auto slot = std::make_unique<int>(41);
    int* address = slot.get();
    auto result = take(slot);`,
      checks: [
        ["Original address preserved", "result.get() == address"],
        ["Source empty", "!slot"],
        ["Value unchanged", "*result == 41"],
        ["Empty slot accepted", "!take(slot)"],
      ],
    },
  },
  {
    id: "raii",
    title: "RAII & scope guards",
    minutes: 7,
    summary:
      "Make cleanup automatic across normal returns, early exits and errors.",
    concept:
      "A Python with block pairs entry with exit. In C++, you can put that pairing in a type. Acquire the resource in a constructor, release it in the destructor. Fully constructed automatic objects are destroyed in reverse construction order on scope exit, including during ordinary exception unwinding.",
    example: `void update(std::mutex& m, bool skip) {
    std::lock_guard<std::mutex> guard{m};
    if (skip) return;  // still unlocks
    // modify protected data
}`,
    mechanism:
      "An unnamed temporary guard would disappear at the end of its full expression. Name the guard and keep its scope short. Copying a guard can duplicate cleanup, so delete copy operations or use an established ownership type. Destructors used for cleanup should avoid throwing.",
    experiment:
      "Trace nested guards with constructor and destructor logs. Move a guard into a smaller scope and check exactly which work remains under the lock.",
    quiz: [
      q(
        "Two local guards a then b are constructed. Which is destroyed first at normal exit?",
        ["a", "Both simultaneously", "b", "Unspecified"],
        2,
        "Scope exit unwinds the local objects in reverse order.",
      ),
      q(
        "How long does the temporary in std::lock_guard{m}; live?",
        [
          "Until the semicolon",
          "Until function exit",
          "Until m is destroyed",
          "Until another thread arrives",
        ],
        0,
        "The temporary dies at the end of this full expression.",
      ),
      q(
        "What happens if an object constructor throws?",
        [
          "Its destructor always runs",
          "Fully constructed member subobjects are destroyed",
          "Every allocation is freed automatically",
          "All destructors are skipped",
        ],
        1,
        "The complete object never finished construction. Its already constructed bases and members unwind.",
      ),
    ],
    drill: {
      title: "Count active scopes",
      task: "Implement a non-copyable Guard that increments a referenced count on construction and decrements it on destruction. Support nested guards.",
      starter: `#include <type_traits>

class Guard {
    int& count;
public:
    explicit Guard(int& n) : count(n) {}
    ~Guard() {}
};`,
      solution: `#include <type_traits>

class Guard {
    int& count;
public:
    explicit Guard(int& n) : count(n) { ++count; }
    ~Guard() { --count; }
    Guard(const Guard&) = delete;
    Guard& operator=(const Guard&) = delete;
};`,
      hint: "Delete the copy constructor and copy assignment. A reference member can be initialized in the member initializer list.",
      setup: `    int n = 5, inside, nested, after;
    {
        Guard a(n);
        inside = n;
        { Guard b(n); nested = n; }
        after = n;
    }`,
      checks: [
        ["One active guard", "inside == 6"],
        ["Nested scope", "nested == 7 && after == 6"],
        ["Restores initial value", "n == 5"],
        [
          "Copy disabled",
          "!std::is_copy_constructible_v<Guard> && !std::is_copy_assignable_v<Guard>",
        ],
      ],
    },
  },
];
