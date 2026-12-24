import { question as q, type Lesson } from "./model";

const arena = `#include <cstddef>
#include <memory>

struct Arena {
    alignas(16) std::byte bytes[64]{};
    std::size_t used = 0;

    void* take(std::size_t size, std::size_t alignment) {`;

const resourceExample = `#include <memory_resource>
#include <vector>

using Prices = std::pmr::vector<int>;

Prices collect(std::pmr::memory_resource& resource) {`;

export const allocators: Lesson[] = [
  {
    id: "arena",
    title: "Aligned arena allocation",
    minutes: 10,
    summary:
      "Build a bump allocator and account for every byte of alignment padding.",
    intro:
      "A feed handler needs scratch space for one message. Instead of allocating each field separately on the heap, give the message a fixed array of bytes. A single number, `used`, marks the first available byte. The catch is that the next object might need a stricter alignment than the last one.",
    sections: [
      {
        id: "pad",
        title: "Account for the gap before the object",
        blocks: [
          "Suppose the buffer begins on a 16-byte boundary. The first field occupies offsets 0 through 2. A 12-byte block that needs 8-byte alignment can start at offset 8, so we have to skip offsets 3 through 7.",
          "`std::align` in `<memory>` takes an alignment, a requested size, a pointer and the remaining byte count. It updates the last two arguments by reference. Watch which bytes it subtracts.",
          {
            code: `alignas(16) std::byte bytes[64];
void* cursor = bytes + 3;
std::size_t free = 61;

void* result = std::align(8, 12, cursor, free);
// result == bytes + 8
// free == 56 before consuming the 12 bytes`,
          },
          "The returned pointer and `cursor` both point at offset 8. The 56 available bytes still include the requested block. The caller must consume its 12 bytes, leaving 44. The new `used` is therefore `64 - 44`, or 20.",
          {
            predict:
              "What happens if the next request is one byte aligned to 16?",
            explanation:
              "Offset 20 rounds up to 32. The gap costs 12 bytes, the payload costs one, and the next free offset is 33.",
          },
        ],
      },
      {
        id: "fail",
        title: "Keep the cursor intact on failure",
        blocks: [
          "Go back to `used == 20`. A request for 44 bytes looks like an exact fit. If it requires 16-byte alignment, the earliest legal start is 32. Only 32 bytes fit there.",
          {
            code: `void* p = bytes + 20;
std::size_t space = 44;
void* block = std::align(16, 44, p, space);
// block == nullptr, p == bytes + 20, space == 44`,
          },
          "On failure `std::align` returns `nullptr` and leaves both references unchanged. In the drill, work with local copies and update `used` only on success. A smaller request can still use the same space.",
        ],
      },
      {
        id: "reuse",
        title: "Separate storage from object lifetime",
        blocks: [
          "Reserving bytes for a class does not call its constructor. For example, if a message owns a string, create the object in the aligned space with `std::construct_at` and arrange for its destructor to run.",
          {
            code: `// Assume take returned enough aligned storage.
auto* name = std::construct_at(
    static_cast<std::string*>(storage), "EURUSD"
);
// Finish all uses of name here.
std::destroy_at(name);`,
          },
          "Rewinding `used` only changes a number. Before resetting the whole arena, finish all client reads and run any required destructors. Otherwise a client could read a different message, or a string could leak its heap buffer.",
        ],
      },
    ],
    experiment:
      "Trace the offsets for allocations of 3, 12 and 1 bytes with alignments 1, 8 and 16. Check your predictions in the drill. Then try a request that would fit before alignment but fail after padding.",
    quiz: [
      q(
        "pad",
        "A 64-byte arena starts on a 16-byte boundary. After using 3 bytes, you allocate 12 more with 8-byte alignment. How many bytes remain?",
        ["61", "56", "44", "49"],
        2,
        "Five padding bytes and twelve payload bytes consume 17 of the original 61.",
      ),
      q(
        "fail",
        "What happens when std::align cannot fit the block?",
        [
          "It returns nullptr without changing the arguments",
          "It rounds down",
          "It allocates from the heap",
          "It throws std::bad_alloc",
        ],
        0,
        "The caller chooses how to handle exhaustion. There is no automatic fallback.",
      ),
      q(
        "reuse",
        "When can a batch arena safely reuse storage containing live objects with required cleanup?",
        [
          "After the first allocation",
          "At a scheduler tick",
          "Whenever used reaches capacity",
          "After clients finish and the required destructors run",
        ],
        3,
        "Rewinding a cursor does not release the resources owned by the objects.",
      ),
    ],
    drill: {
      title: "Advance a bounded cursor",
      task: "Complete take for positive sizes and valid power-of-two alignments up to 16. Return the earliest aligned address. Count padding in used. If there is insufficient space, return nullptr and leave used unchanged.",
      starter: `${arena}
        return nullptr;
    }
};`,
      solution: `${arena}
        void* cursor = bytes + used;
        std::size_t space = sizeof(bytes) - used;

        if (!std::align(alignment, size, cursor, space)) {
            return nullptr;
        }

        used = sizeof(bytes) - space + size;
        return cursor;
    }
};`,
      hint: "Pass a local void* and remaining capacity to std::align. Commit the new cursor only after it succeeds.",
      setup: "    Arena a;",
      checks: [
        [
          "First block starts at byte zero",
          "a.take(3, 1) == a.bytes && a.used == 3",
        ],
        [
          "Five bytes of padding",
          "a.take(12, 8) == a.bytes + 8 && a.used == 20",
        ],
        [
          "Padding can exhaust the buffer",
          "a.take(44, 16) == nullptr && a.used == 20",
        ],
        [
          "Exact fit succeeds after failure",
          "a.take(32, 16) == a.bytes + 32 && a.used == 64",
        ],
        ["Full arena rejects writes", "!a.take(1, 1) && a.used == 64"],
      ],
    },
  },
  {
    id: "pmr",
    title: "Polymorphic memory resources",
    minutes: 10,
    summary:
      "Route a standard container through a caller-owned resource and count allocations.",
    intro:
      "Suppose a function collects prices into a vector. In production you want to use a fixed scratch buffer. In a test you want to count every allocation. How can you switch between these without changing the function’s return type?",
    sections: [
      {
        id: "borrow",
        title: "Give a vector a storage provider",
        blocks: [
          "The `pmr` in `std::pmr::vector<int>` stands for polymorphic memory resource. This vector stores an allocator that refers to a `std::pmr::memory_resource`. Requests for storage go through virtual functions on that resource. The vector still constructs and destroys its elements.",
          "Here `scratch` provides the bytes, `pool` hands out regions of those bytes, and `prices` asks the pool for storage. These types come from `<memory_resource>` and `<vector>`.",
          {
            code: `std::byte scratch[4096];
std::pmr::monotonic_buffer_resource pool{
    scratch, sizeof scratch,
    std::pmr::null_memory_resource()
};
std::pmr::vector<int> prices{&pool};
prices.reserve(128);`,
          },
          "`&pool` gives the vector a pointer to the resource. Local variables are destroyed in reverse declaration order, so `prices` goes away first. Returning `prices` from this scope would leave the caller dependent on a destroyed pool. The drill takes a resource from the caller so that it can outlive the returned vector.",
        ],
      },
      {
        id: "growth",
        title: "Follow the cost of growing the vector",
        blocks: [
          "`reserve(128)` asks for room for at least 128 integers. It leaves the size at zero. Insertions up to that capacity need no replacement buffer. `resize(128)` would create 128 elements before your first insertion.",
          "Suppose a vector grows through capacities 1, 2, 4 and 8. Each time it moves the elements to new storage, it returns the old block to its allocator. A monotonic pool ignores those individual deallocations.",
          {
            predict:
              "With four-byte integers, how many bytes do those four allocations occupy before padding?",
            explanation:
              "The requests total (1 + 2 + 4 + 8) × 4 = 60 bytes. Only 32 belong to the final buffer. The growth sequence is illustrative. The standard leaves the growth factor to the implementation.",
          },
          "The drill counts calls from the vector to its resource. Reserving the known batch size once while the vector is empty gives you a single request.",
        ],
      },
      {
        id: "upstream",
        title: "Decide what happens when scratch fills up",
        blocks: [
          "A monotonic pool normally asks an upstream resource for another block when the current one runs out. Supplying `std::pmr::null_memory_resource()` sets a hard boundary. Any allocation routed to it throws `std::bad_alloc`.",
          {
            code: `// With four-byte ints this needs at least 8192 bytes.
prices.reserve(2048);`,
          },
          "That request exceeds the entire 4096-byte buffer. A fallback allocation would defeat a fixed memory budget. With the null upstream the caller has to handle failure. Destroy the vector before calling `pool.release()`. Even `prices.clear()` retains a reference to its capacity.",
        ],
      },
    ],
    experiment:
      "Use the counting resource in the test harness as a model for a native experiment. Log the requested bytes with and without reserve. Predict which events are visible if the counter sits upstream of the pool instead of directly beneath the vector.",
    quiz: [
      q(
        "borrow",
        "What does a pmr::vector borrow from its caller?",
        [
          "The lifetime of each element",
          "A memory_resource",
          "A copy of the entire arena",
          "A fixed capacity",
        ],
        1,
        "The allocator refers to a resource that must remain valid through the vector's use of it.",
      ),
      q(
        "growth",
        "Why can repeated growth consume extra space in a monotonic pool?",
        [
          "All values are boxed",
          "The allocator duplicates each object",
          "Old allocations are retained until bulk release",
          "reserve always doubles size",
        ],
        2,
        "Individual deallocation has no effect on this resource.",
      ),
      q(
        "upstream",
        "What is the effect of using null_memory_resource as the upstream resource?",
        [
          "An upstream allocation throws",
          "It silently uses malloc",
          "It returns a pointer to zeroed bytes",
          "It disables alignment",
        ],
        0,
        "It provides an explicit failure boundary when the original buffer cannot satisfy a request.",
      ),
    ],
    drill: {
      title: "Build a batch in one allocation",
      task: "Return a Prices vector containing the integers 1 through 64 in order. Use the supplied resource and make exactly one allocation from it. The caller owns the resource.",
      starter: `${resourceExample}
    Prices prices{&resource};
    for (int i = 1; i <= 64; ++i) {
        prices.push_back(i);
    }
    return prices;
}`,
      solution: `${resourceExample}
    Prices prices{&resource};
    prices.reserve(64);
    for (int i = 1; i <= 64; ++i) {
        prices.push_back(i);
    }
    return prices;
}`,
      hint: "The initial size should be zero. Give the container its full storage budget before the first insertion.",
      setup: `    struct Counter : std::pmr::memory_resource {
        int calls = 0;
        std::pmr::monotonic_buffer_resource pool;

        void* do_allocate(std::size_t n, std::size_t alignment) override {
            ++calls;
            return pool.allocate(n, alignment);
        }

        void do_deallocate(void*, std::size_t, std::size_t) override {}

        bool do_is_equal(const memory_resource& other) const noexcept override {
            return this == &other;
        }
    } counter;
    auto values = collect(counter);
    bool ordered = values.size() == 64;
    for (int i = 0; ordered && i < 64; ++i) {
        ordered = values[i] == i + 1;
    }`,
      checks: [
        ["Contents and order", "ordered"],
        ["Allocator retained", "values.get_allocator().resource() == &counter"],
        ["One storage request", "counter.calls == 1"],
      ],
    },
  },
];
