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
    minutes: 9,
    summary:
      "Build a bump allocator and account for every byte of alignment padding.",
    concept:
      "A matching engine might need temporary storage for only one event. Give that event a buffer and a cursor. Each allocation advances the cursor. Reset the buffer once, after all users have finished. This makes the common path small and the maximum storage explicit.",
    example: `alignas(16) std::byte bytes[64];
void* cursor = bytes + 3;
std::size_t free = 61;

void* result = std::align(8, 12, cursor, free);
// result == bytes + 8
// free == 56 before consuming the 12 bytes`,
    mechanism:
      "std::align takes the candidate pointer and space by reference. On success, it subtracts the skipped prefix from space. You must then account for the requested size. Here the next free byte is 20. On failure neither argument changes. Storage alone does not run a constructor. Use std::construct_at for an object that needs construction and arrange destruction before reuse.",
    experiment:
      "Trace the offsets for allocations of 3, 12 and 1 bytes with alignments 1, 8 and 16. Check your predictions in the drill. Then try a request that would fit before alignment but fail after padding.",
    quiz: [
      q(
        "A 64-byte arena starts on a 16-byte boundary. After using 3 bytes, you allocate 12 more with 8-byte alignment. How many bytes remain?",
        ["61", "56", "44", "49"],
        2,
        "Five padding bytes and twelve payload bytes consume 17 of the original 61.",
      ),
      q(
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
    minutes: 9,
    summary:
      "Route a standard container through a caller-owned resource and count allocations.",
    concept:
      "std::pmr::vector<T> uses a polymorphic allocator. Different instances of the same vector type can borrow different memory resources. The resource handles storage through virtual operations. The vector still manages element construction, destruction and growth.",
    example: `std::byte scratch[4096];
std::pmr::monotonic_buffer_resource pool{
    scratch, sizeof scratch,
    std::pmr::null_memory_resource()
};
std::pmr::vector<int> prices{&pool};
prices.reserve(128);`,
    mechanism:
      "A monotonic resource ignores individual deallocations. During vector growth, retired buffers can therefore consume space until release or resource destruction. Pre-sizing helps. An exhausted resource normally requests a larger block upstream. null_memory_resource makes such requests fail with std::bad_alloc. Destroy the vector before releasing the pool, even if the vector has been cleared.",
    experiment:
      "Use the counting resource in the test harness as a model for a native experiment. Log the requested bytes with and without reserve. Predict which events are visible if the counter sits upstream of the pool instead of directly beneath the vector.",
    quiz: [
      q(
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
