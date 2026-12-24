import { question as q, type Lesson } from "./model";

export const moves: Lesson[] = [
  {
    id: "move",
    title: "Move semantics & ownership",
    minutes: 8,
    summary:
      "Trace value categories and transfer a resource without copying it.",
    intro:
      "An order arrives in a queue. You want to hand its storage to a consumer without copying the order or leaving two owners responsible for deleting it. Follow the pointer through that handoff. The point at which ownership changes is easy to misidentify.",
    sections: [
      {
        id: "cast",
        title: "Which line actually moves the resource?",
        blocks: [
          "Python assignment usually gives the same object another name. In C++, declaring `auto b = a;` normally constructs another object. A `std::unique_ptr<int>` owns one dynamically allocated integer and deletes it when the owner dies. Its copy constructor is deleted because two independent owners would both try to delete the same integer.",
          {
            code: `#include <memory>
#include <utility>

auto p = std::make_unique<int>(42);
auto address = p.get();
auto&& candidate = std::move(p);
// p still owns the int here.

auto next = std::move(p);
// next.get() == address, p.get() == nullptr`,
          },
          "`p.get()` observes the address without transferring ownership. `std::move(p)` casts the expression to an xvalue, meaning an overload can treat that object as expendable. Binding a reference to that expression creates an alias. Initializing `next` instead selects the move constructor. That constructor transfers the pointer and empties the source. The integer itself stays at the same address.",
        ],
      },
      {
        id: "named",
        title: "A named reference behaves like an lvalue",
        blocks: [
          "A value category describes an expression. An lvalue such as `p` identifies an object you can refer to again. A temporary such as `Order{}` is an rvalue. An xvalue is also an rvalue. The type written on a parameter and the category of its name inside the function are different questions.",
          {
            code: `using Order = std::unique_ptr<int>;
void consume(Order order);

void pass(Order&& x) {
    // consume(x);  // would need a copy
    consume(std::move(x));
}`,
          },
          "Inside `pass`, the name `x` is an lvalue. Constructing the by-value parameter from it would require the deleted copy constructor. Mark the final use explicitly when the intent is to give the resource away.",
          {
            predict: "What if x is a const Order&?",
            explanation:
              "The cast preserves const. A normal unique_ptr move constructor needs a mutable source so it can clear it. Copying is forbidden too, so this call fails to compile.",
          },
        ],
      },
      {
        id: "after",
        title: "What can you do with the source?",
        blocks: [
          "The answer comes from the type’s contract. After move construction into another `unique_ptr`, the source is empty. A moved-from standard vector is valid but its value is generally unspecified. You cannot infer its size or capacity from one implementation’s behavior.",
          {
            code: `std::vector<int> batch{2, 3};
auto queued = std::move(batch);

batch.clear();      // valid
batch.push_back(5); // now batch contains 5`,
          },
          "Indexing `batch[0]` immediately after the move could violate the indexing precondition. Clearing or assigning a new value first is safe. In the drill the argument is a reference to the caller’s slot. Returning the pointer by value requires transferring ownership from that particular slot. Check the original address as well as the value.",
        ],
      },
    ],
    experiment:
      "Write overloads taking int& and int&&. Pass a named int&& variable to each, with and without std::move, and predict the overload selected.",
    quiz: [
      q(
        "cast",
        "For a named object p, what does evaluating std::move(p) do by itself?",
        [
          "The resource is freed",
          "It produces an xvalue referring to p",
          "The object is copied",
          "The source becomes null",
        ],
        1,
        "It changes overload resolution. No resource transfer happens until another operation uses it.",
      ),
      q(
        "named",
        "Inside void f(T&& x), the expression x is…",
        ["an lvalue", "an xvalue", "a prvalue", "always const"],
        0,
        "A named variable used as an expression is an lvalue here.",
      ),
      q(
        "after",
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
    minutes: 8,
    summary:
      "Make cleanup automatic across normal returns, early exits and errors.",
    intro:
      "Suppose a function locks a mutex, checks an order, and returns early on invalid input. Where should the unlock go? Adding it before every return works until a new return or exception appears. A guard lets the lifetime of a local object determine how long the lock is held.",
    sections: [
      {
        id: "scope",
        title: "Make cleanup follow scope",
        blocks: [
          "RAII stands for Resource Acquisition Is Initialization. A constructor establishes responsibility for a resource and the destructor releases it. Think of Python’s `with` block. In C++, a named local object provides the lifetime boundary.",
          {
            code: `#include <mutex>

void update(std::mutex& m, bool skip) {
    std::lock_guard<std::mutex> guard{m};
    if (skip) return;
    // Change the protected data here.
}`,
          },
          "Constructing `guard` locks `m`. Both the early return and normal exit destroy the guard and unlock the mutex. If you construct local guards `a` and then `b`, the scope destroys `b` first. That allows the later object to use the earlier one during cleanup.",
        ],
      },
      {
        id: "temporary",
        title: "Give the guard a name",
        blocks: [
          {
            code: `std::lock_guard{m}; // locks, then unlocks
// This line runs without that lock.

{
    std::lock_guard guard{m};
    // The lock lasts to the closing brace.
}`,
          },
          "The first statement creates a temporary. It dies at the end of that full expression, here the semicolon. The named guard in the inner block lives across the operations you put inside it. Keep slow work such as logging outside the block if the protected data can safely be copied out.",
          {
            predict:
              "If you return from inside the braces, does the lock leak?",
            explanation:
              "No. Returning exits the scope and destroys the named guard. The lock would also be released during normal exception unwinding.",
          },
        ],
      },
      {
        id: "failure",
        title: "What if construction itself fails?",
        blocks: [
          {
            code: `struct Session {
    std::lock_guard<std::mutex> guard;

    explicit Session(std::mutex& m) : guard(m) {
        validate();  // suppose this throws
    }
    void validate();
};`,
          },
          "The member initializer after the colon constructs `guard` before the constructor body starts. If `validate()` throws, the enclosing `Session` never finishes construction. Its destructor does not run. C++ unwinds the fully constructed members and bases in reverse construction order. That includes `guard`, which releases the mutex.",
          "This is why an owning member helps during partial construction. A raw pointer member alone does no cleanup for an allocation it points to. Destructors performing cleanup should avoid throwing.",
        ],
      },
      {
        id: "copy",
        title: "Prevent a second cleanup",
        blocks: [
          "In the drill your guard tracks a count instead of a mutex. Bind its reference member in the initializer list, increment on entry and decrement on exit. A default copy would bind a second guard to the same counter without performing another increment.",
          {
            code: `// Inside a class named Guard
Guard(const Guard&) = delete;
Guard& operator=(const Guard&) = delete;`,
          },
          "The first declaration rejects copy construction. The second rejects copy assignment. Trace two nested guards starting from 5. You should see 6, then 7, then 6, then 5.",
        ],
      },
    ],
    experiment:
      "Trace nested guards with constructor and destructor logs. Move a guard into a smaller scope and check exactly which work remains under the lock.",
    quiz: [
      q(
        "scope",
        "Two local guards a then b are constructed. Which is destroyed first at normal exit?",
        ["a", "Both simultaneously", "b", "Unspecified"],
        2,
        "Scope exit unwinds the local objects in reverse order.",
      ),
      q(
        "temporary",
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
        "failure",
        "A constructor throws in its body after initializing its members. It does not delegate to another constructor. What gets cleaned up?",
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
