import { question as q, type Lesson } from "./model";

export const containers: Lesson[] = [
  {
    id: "reserve",
    title: "Vector growth & invalidation",
    minutes: 7,
    summary:
      "Move allocation out of the hot path and understand when addresses become invalid.",
    intro:
      "Your service handles batches of up to 1,024 order IDs. Nearly every insertion takes the same amount of time, then one insertion takes much longer. Follow the storage behind a vector to see which insertion pays for growth.",
    sections: [
      {
        id: "capacity",
        title: "Count objects and storage separately",
        blocks: [
          "A `std::vector<int>` stores its integers next to each other. `size()` tells you how many live integers it holds. `capacity()` tells you how many will fit before the vector has to acquire more storage.",
          {
            code: `std::vector<int> ids;
ids.reserve(100); // size 0, capacity at least 100
ids.push_back(7); // size 1
ids.resize(3);    // now contains 7, 0, 0
ids.clear();      // size 0, capacity unchanged`,
          },
          "After `reserve(100)`, accessing `ids[0]` is invalid until you create an element. `resize` changes the number of elements. `clear` destroys them and retains storage. A smaller `reserve` request leaves the existing capacity alone. This lets you reuse one buffer across batches.",
        ],
      },
      {
        id: "addresses",
        title: "When does a pointer go stale?",
        blocks: [
          {
            code: `std::vector<int> ids;
ids.reserve(1024);   // still empty
ids.push_back(7);
int* first = ids.data();
ids.push_back(9);    // first still valid`,
          },
          "Both pushes fit in the reserved allocation. Now imagine `size() == capacity()`. One more push needs new storage. The vector constructs elements there and retires its old storage. Every pointer, reference and iterator into the previous allocation becomes invalid. A saved index can still locate the same value after this append.",
          "Even when the allocation stays put, a push changes the end of the range. The old `end()` iterator is invalid. If a move constructor might throw and copying is available, an implementation may copy during relocation to preserve the original elements if the operation fails.",
        ],
      },
      {
        id: "cost",
        title: "What amortized constant time hides",
        blocks: [
          "Imagine a vector that grows through capacities 1, 2, 4 and 8. The fifth insertion relocates four elements. Insertions six through eight fit. Across eight pushes, the growth steps relocate 1 + 2 + 4 = 7 elements in total.",
          {
            predict:
              "With that growth policy, which push pays for moving eight values?",
            explanation:
              "The ninth. Capacity is eight after the eighth push. The next one needs more storage.",
          },
          "Geometric growth spreads the cost across many cheap pushes. That is the meaning of amortized constant time here. The slowest individual push can still take linear time. The standard does not prescribe a growth factor. Repeatedly reserving exactly one extra slot can defeat the implementation’s growth strategy.",
        ],
      },
    ],
    experiment:
      "Log capacity changes over 10,000 pushes. Compare a single up-front reserve with reserving size()+1 on every insertion. The growth factor is an implementation choice.",
    quiz: [
      q(
        "capacity",
        "What is the size after reserving 100 on an empty vector?",
        ["100", "1", "0", "Implementation-defined"],
        2,
        "reserve changes the available storage. It constructs no elements.",
      ),
      q(
        "addresses",
        "What is invalidated by a push that reallocates?",
        [
          "Only end()",
          "All iterators, pointers and references into the old storage",
          "Only pointers",
          "Nothing for integers",
        ],
        1,
        "The elements live at new addresses.",
      ),
      q(
        "cost",
        "Which guarantee describes a sequence of ordinary push_back calls?",
        [
          "Amortized constant cost per call",
          "Every call is constant time",
          "No allocator calls",
          "Exactly doubling capacity",
        ],
        0,
        "Occasional relocation may still cost linear time.",
      ),
    ],
    drill: {
      title: "Prepare a batch buffer",
      task: "Clear the previous batch and ensure capacity for at least n ints. Preserve the allocation if it is already large enough. Do not create placeholder elements.",
      starter: `#include <vector>
#include <cstddef>

void prepare(std::vector<int>& batch, std::size_t n) {
    batch.resize(n);
}`,
      solution: `#include <vector>
#include <cstddef>

void prepare(std::vector<int>& batch, std::size_t n) {
    batch.clear();
    batch.reserve(n);
}`,
      hint: "clear ends element lifetimes but retains capacity. reserve grows only when necessary.",
      setup: `    std::vector<int> batch{1, 2};
    prepare(batch, 512);
    auto cap = batch.capacity();
    bool empty = batch.empty();
    batch.push_back(8);
    prepare(batch, 0);`,
      checks: [
        ["No placeholders", "empty"],
        ["Enough capacity", "cap >= 512"],
        ["Empty batch clears", "batch.empty()"],
        ["Storage retained", "batch.capacity() == cap"],
      ],
    },
  },
  {
    id: "span",
    title: "Contiguous ranges & spans",
    minutes: 7,
    summary: "Use a single allocation-free interface for arrays and vectors.",
    intro:
      "You want one function that can modify the first few elements of an array, part of a vector or an entire batch. Passing a raw pointer loses the length. Passing a vector by value can copy the batch. A span carries the range with it.",
    sections: [
      {
        id: "storage",
        title: "A range you can walk by address",
        blocks: [
          "A `std::span<int>` from `<span>` borrows a contiguous sequence. For element i, you can compute its address by adding i to the first pointer. A dynamic span typically stores that pointer and an element count. A fixed span such as `std::span<int, 4>` puts the count in the type.",
          {
            code: `int a[]{4, 5, 6};
std::vector<int> b{7, 8, 9};
std::span<int> left{a};
std::span<int> right{b};

right[1] = 80; // b now holds 7, 80, 9`,
          },
          "Arrays and `std::vector<int>` guarantee contiguous storage. A list or set can put nodes at unrelated addresses. A deque can split storage into blocks. Having an indexing operation alone is insufficient.",
        ],
      },
      {
        id: "const",
        title: "Decide what is allowed to change",
        blocks: [
          {
            code: `int a[]{1, 2, 3};
const std::span<int> fixed{a};
fixed[0] = 9; // allowed

std::span<const int> read_only{a};
// read_only[0] = 9; // rejected`,
          },
          "In `fixed`, const applies to the view. You cannot rebind it, but the elements are writable. In `read_only`, const applies to the integers. The view can be reassigned, but modifying an element through it is forbidden.",
          {
            predict:
              "What does the loop for (auto x : fixed) x = 0; do to the array?",
            explanation:
              "Nothing. Each x is a separate int. Write auto& x or int& x to bind a reference to the original element.",
          },
        ],
      },
      {
        id: "lifetime",
        title: "Bound the slice and keep the owner alive",
        blocks: [
          "A span cannot keep a vector alive or track a reallocation. If the buffer disappears, the span dangles. Build the span after the vector has grown, use it during a bounded operation and discard it before changing the storage.",
          {
            code: `// <algorithm> supplies std::min
void increment_prefix(std::span<int> values, std::size_t n) {
    auto count = std::min(n, values.size());
    for (int& value : values.first(count)) {
        ++value;
    }
}`,
          },
          "In C++20, `first(count)` requires `count <= size()`. The call to `std::min` enforces that condition. On a three-element span, requesting five now visits three. Requesting zero produces an empty range. The drill uses the same traversal to clear a prefix.",
        ],
      },
    ],
    experiment:
      "Apply increment_prefix to the array {1, 2, 3} with n = 2. Compare the result with a loop that uses int value instead of int& value. Then change the element type to const int and explain the compiler error.",
    quiz: [
      q(
        "const",
        "Which view allows reading but prevents mutation through its elements?",
        [
          "const std::span<int>",
          "std::span<const int>",
          "int* const",
          "std::span<int>",
        ],
        1,
        "Const applies to the pointed-to integers.",
      ),
      q(
        "storage",
        "Which container supplies a contiguous range of ordinary ints?",
        [
          "std::list<int>",
          "std::deque<int> in general",
          "std::set<int>",
          "std::vector<int>",
        ],
        3,
        "A vector of int guarantees contiguous elements.",
      ),
      q(
        "lifetime",
        "What happens to a span after its owner releases the buffer?",
        [
          "It dangles",
          "It gains ownership",
          "It throws automatically",
          "It becomes empty",
        ],
        0,
        "The view carries no ownership or lifetime tracking.",
      ),
    ],
    drill: {
      title: "Normalize a prefix in place",
      task: "Set the first n elements to zero through a span. If n exceeds the range, clear the whole range. Leave the suffix untouched.",
      starter: `#include <span>
#include <algorithm>

void clear_prefix(std::span<int> xs, std::size_t n) {
    // Work directly on the original elements.
}`,
      solution: `#include <span>
#include <algorithm>

void clear_prefix(std::span<int> xs, std::size_t n) {
    for (int& value : xs.first(std::min(n, xs.size()))) {
        value = 0;
    }
}`,
      hint: "Clamp the count before taking first(count). Use a reference to mutate each element.",
      setup: `    int a[]{2, 3, 4}, b[]{7}, c[]{9};
    clear_prefix(a, 2);
    clear_prefix(b, 100);
    clear_prefix(c, 0);
    clear_prefix({}, 8);`,
      checks: [
        ["Original prefix changed", "a[0] == 0 && a[1] == 0"],
        ["Suffix preserved", "a[2] == 4"],
        ["Oversize count clamped", "b[0] == 0"],
        ["Zero leaves input alone", "c[0] == 9"],
      ],
    },
  },
];
