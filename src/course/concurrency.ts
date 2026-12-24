import { question as q, type Lesson } from "./model";

export const concurrency: Lesson[] = [
  {
    id: "publish",
    title: "Acquire & release ordering",
    minutes: 10,
    summary:
      "Publish a payload between threads and reason about the happens-before relationship.",
    intro:
      "A producer writes a price. A consumer waits for a flag and reads that price. Making the flag atomic solves one problem immediately, access to the flag itself. What makes the ordinary read of the price safe?",
    sections: [
      {
        id: "handoff",
        title: "Trace four operations in order",
        blocks: [
          {
            code: `#include <atomic>

int price = 0;
std::atomic<bool> ready{false};

// One call in the producer thread
void publish() {
    price = 42;
    ready.store(true, std::memory_order_release);
}

// Called by the consumer thread
int try_read() {
    if (!ready.load(std::memory_order_acquire)) {
        return -1;
    }
    return price;
}`,
          },
          "Assume only one publication and no later writes. First, the producer writes 42 before its release store. Second, an acquire load that reads true from that store synchronizes with it. Finally, the consumer reads the price after that load.",
          "Those three relationships form a chain from the write to the read. C++ calls the resulting ordering happens-before. A load that sees false has no such guarantee, which is why that path returns without touching the price.",
        ],
      },
      {
        id: "relaxed",
        title: "What a relaxed counter guarantees",
        blocks: [
          "Every atomic object has a modification order, a single order for modifications to that object. A relaxed atomic operation still participates in the applicable atomicity rules. For example, two threads each calling `count.fetch_add(1, std::memory_order_relaxed)` once will take a zero counter to two when both have finished.",
          {
            predict:
              "Can you replace both flag operations with relaxed ordering if the flag itself is still atomic?",
            explanation:
              "No. The flag stays race-free, but the required ordering between the ordinary price write and read is gone. Without other synchronization, those conflicting accesses constitute a data race.",
          },
          "For this one-way publication the weakest sufficient store order among relaxed and release is release. Pair it with an acquire load. A release store orders the producer’s preceding work, and the matching acquire orders the consumer’s subsequent work.",
        ],
      },
      {
        id: "reuse",
        title: "The flag only answers one question",
        blocks: [
          "Seeing true tells the consumer the producer finished writing. It gives the producer no information about whether the consumer finished reading. Imagine the consumer is interrupted just after its successful load. An immediate second write could race with the pending read.",
          {
            code: `// To reuse a single slot, the consumer can acknowledge
// after copying the payload.
int local = price;
ready.store(false, std::memory_order_release);`,
          },
          "In a two-way protocol the producer must wait for the matching acquire observation of the empty state before writing again. Both threads must follow the protocol. The later queue lesson uses separate cursors to express these two directions.",
        ],
      },
    ],
    experiment:
      "Write the four operations from publish and try_read on paper. Add the arrows in each thread, then the edge between threads. Remove the acquire and identify exactly which two accesses are now unordered. Browser tests can check the requested orders, but cannot establish this proof.",
    quiz: [
      q(
        "handoff",
        "A producer publishes a flag once with a release store. What makes the consumer’s acquire load synchronize with it?",
        [
          "Any load of the same type",
          "Reading the value from the release store",
          "Waiting long enough",
          "Using volatile",
        ],
        1,
        "In this one-shot example the load must observe the release store.",
      ),
      q(
        "relaxed",
        "What does memory_order_relaxed guarantee for an atomic counter?",
        [
          "Visibility of every earlier unrelated write",
          "A global lock",
          "Atomic access and a modification order for that object",
          "No cache traffic",
        ],
        2,
        "Relaxed atomic operations still participate in that atomic object’s modification order.",
      ),
      q(
        "reuse",
        "A producer sets a ready flag to publish a non-atomic payload. Can it immediately overwrite the payload without waiting for the consumer?",
        [
          "No, the reader might still access it",
          "Yes, release locks the payload",
          "Yes, acquire makes a copy",
          "Only with volatile",
        ],
        0,
        "The producer needs evidence that the reader has finished before reuse.",
      ),
    ],
    drill: {
      title: "Choose publication orders",
      task: "Return the weakest release store and acquire load orders for the one-shot handoff. The tests check your selected orders and single-threaded behavior. They cannot prove concurrent safety.",
      starter: `#include <atomic>

constexpr auto publish_order() {
    return std::memory_order_relaxed;
}

constexpr auto observe_order() {
    return std::memory_order_relaxed;
}`,
      solution: `#include <atomic>

constexpr auto publish_order() {
    return std::memory_order_release;
}

constexpr auto observe_order() {
    return std::memory_order_acquire;
}`,
      hint: "The store publishes earlier writes. The reader must acquire before accessing them.",
      setup: `    std::atomic<bool> ready{false};
    ready.store(true, publish_order());`,
      checks: [
        ["Producer releases", "publish_order() == std::memory_order_release"],
        ["Consumer acquires", "observe_order() == std::memory_order_acquire"],
        ["Flag visible on this thread", "ready.load(observe_order())"],
      ],
    },
  },
  {
    id: "sharing",
    title: "False sharing & cache lines",
    minutes: 8,
    summary:
      "Separate independent writes to limit coherence traffic between cores.",
    intro:
      "Thread A owns a counter for buys. Thread B owns a counter for sells. Neither touches the other’s counter. Yet the program slows down when the counters sit next to each other. To explain that, look at the unit of data the hardware tracks.",
    sections: [
      {
        id: "line",
        title: "Separate variables can share one line",
        blocks: [
          "A CPU cache stores chunks of adjacent memory called lines. Assume 64-byte lines. Addresses 128 and 132 lie in the same line, spanning 128 through 191. On a typical cache-coherent multicore CPU, a core writing either address needs permission to modify that line.",
          "If the writers alternate across cores, the hardware can spend time transferring write permission and invalidating other cached copies. That extra coherence traffic is false sharing. The C++ objects are distinct and can be free of data races. The interference happens because the hardware tracks a coarser range.",
          {
            predict:
              "Would changing both increments to relaxed atomic operations force the counters onto separate lines?",
            explanation:
              "No. Relaxed changes memory ordering. It does not change either address.",
          },
        ],
      },
      {
        id: "type",
        title: "Align the element type",
        blocks: [
          {
            code: `struct alignas(64) Counter {
    std::atomic<unsigned> value{0};
};
Counter counters[2];`,
          },
          "A declaration `alignas(64) int a[2]` aligns the start of the array. With four-byte integers, the next element still sits four bytes away. The wrapper above applies the alignment requirement to each `Counter`. Because every element must be aligned, its stride is a multiple of 64.",
          "For this small payload the target gives the type a 64-byte stride. Check both `alignof(Counter)` and `sizeof(Counter)` before assuming that result. The actual hardware line size is also a target assumption.",
        ],
      },
      {
        id: "tradeoff",
        title: "Pay for fewer transfers with more storage",
        blocks: [
          "Suppose you have 1,024 four-byte counters. Packed together they occupy 4 KiB. At 64 bytes per counter they occupy 64 KiB. A reader aggregating all the results now visits far more lines, and the larger range can require more address translations.",
          "Separate frequently written counters when measurements justify it. When a single thread owns a group of counters, keep that group together and separate it from the next thread’s group.",
        ],
      },
    ],
    experiment:
      "On native hardware, pin two writers to different physical cores and compare packed counters with separated counters using relaxed increments. Inspect coherence events where supported. Compare against a single-thread control.",
    quiz: [
      q(
        "line",
        "Two cores repeatedly write different words on one cache line. What can increase because of false sharing?",
        [
          "Type safety",
          "Coherence traffic",
          "Object lifetime",
          "Template deduction",
        ],
        1,
        "Exclusive write ownership is usually tracked at cache-line granularity.",
      ),
      q(
        "type",
        "Which declaration separates array elements for a target with 64-byte lines?",
        [
          "alignas(64) int a[2]",
          "volatile int a[2]",
          "int a[2]",
          "An array of alignas(64) wrapper objects",
        ],
        3,
        "Aligning the array alone only controls its start.",
      ),
      q(
        "tradeoff",
        "What is a likely cost of padding each counter?",
        [
          "A larger working set",
          "Loss of atomicity",
          "A data race",
          "Automatic locking",
        ],
        0,
        "More bytes per counter increase the number of cache lines needed to scan all the counters.",
      ),
    ],
    drill: {
      title: "Isolate writer counters",
      task: "Apply a 64-byte alignment requirement to the Counter type. Keep value atomic and zero-initialized. Target a stride of exactly one 64-byte line.",
      starter: `#include <atomic>

struct Counter {
    std::atomic<unsigned> value{0};
};`,
      solution: `#include <atomic>

struct alignas(64) Counter {
    std::atomic<unsigned> value{0};
};`,
      hint: "The alignment specifier goes after struct and before the type name.",
      setup: "    Counter a[2];",
      checks: [
        ["Type aligned", "alignof(Counter) == 64"],
        ["One line per element", "sizeof(Counter) == 64"],
        [
          "Independent counters",
          "a[0].value.fetch_add(1) == 0 && a[1].value.load() == 0",
        ],
      ],
    },
  },
];
