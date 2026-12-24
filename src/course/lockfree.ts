import { question as q, type Lesson } from "./model";

const increment = `#include <atomic>

bool reserve(std::atomic<unsigned>& used, unsigned limit) {`;

const queue = `#include <atomic>

struct Queue {
    int slots[4]{};
    std::atomic<unsigned> head{0};
    std::atomic<unsigned> tail{0};

    bool push(int value) {`;

export const lockfree: Lesson[] = [
  {
    id: "cas",
    title: "Compare-and-exchange loops",
    minutes: 10,
    summary:
      "Make a conditional reservation with one atomic transition and a retry loop.",
    concept:
      "A check followed by an increment can admit two callers when only one slot remains. Even a separate atomic load and atomic fetch_add leave a gap between the operations. Compare-and-exchange makes a successful update conditional on the exact value you observed.",
    example: `unsigned seen = available.load(std::memory_order_relaxed);
while (seen != 0) {
    if (available.compare_exchange_weak(
            seen, seen - 1, std::memory_order_relaxed)) {
        return true;
    }
}
return false;`,
    mechanism:
      "On failure the operation writes the observed value back into seen. The loop must recheck the condition and recompute the desired value. Weak CAS can fail spuriously. Relaxed ordering suffices for this isolated counter, which publishes no other data. Even on a lock-free implementation a particular thread could retry many times.",
    experiment:
      "Run the native concurrency checks in the README. Compare the result with the limit. Instrument failed retries separately and vary the number of competing workers. Check is_lock_free() on each target before making a lock-free claim.",
    quiz: [
      q(
        "Another thread moved the counter from 5 to 7 before your CAS expecting 5. What does a failed CAS do to expected if it observes 7?",
        ["Leaves 5", "Stores 6", "Stores 7", "Sets it to zero"],
        2,
        "Failure performs a load and reports the value through the expected argument.",
      ),
      q(
        "Why is compare_exchange_weak usually placed in a loop?",
        [
          "It can fail even when the values match",
          "It always adds one",
          "It releases the CPU",
          "It works only on pointers",
        ],
        0,
        "Spurious failure is allowed. The loop must also handle real changes by other threads.",
      ),
      q(
        "What distinguishes lock-free progress from wait-free progress?",
        [
          "They are synonyms",
          "Lock-free operations never retry",
          "Wait-free code can never use atomics",
          "System-wide progress can still allow individual starvation",
        ],
        3,
        "Lock-free progress need not bound the number of steps taken by a particular caller.",
      ),
    ],
    drill: {
      title: "Reserve one slot under contention",
      task: "Increment used only if it is strictly below limit. Return true exactly when you incremented. Use a CAS loop with relaxed ordering for this standalone counter. Browser checks are sequential. The native harness runs competing callers.",
      starter: `${increment}
    used.fetch_add(1, std::memory_order_relaxed);
    return true;
}`,
      solution: `${increment}
    unsigned seen = used.load(std::memory_order_relaxed);
    while (seen < limit) {
        if (used.compare_exchange_weak(
                seen, seen + 1, std::memory_order_relaxed)) {
            return true;
        }
    }
    return false;
}`,
      hint: "Pass a mutable expected value. Let the failed operation refresh it before the next comparison with limit.",
      setup: `    std::atomic<unsigned> used{0};
    std::atomic<unsigned> high{~0u - 1u};`,
      checks: [
        ["Zero capacity", "!reserve(used, 0) && used.load() == 0"],
        [
          "Successful reservations",
          "reserve(used, 2) && reserve(used, 2) && used.load() == 2",
        ],
        [
          "Full or reduced limit",
          "!reserve(used, 2) && !reserve(used, 1) && used.load() == 2",
        ],
        [
          "No wrap at maximum",
          "reserve(high, ~0u) && !reserve(high, ~0u) && high.load() == ~0u",
        ],
      ],
    },
  },
  {
    id: "spsc",
    title: "Single-producer queues",
    minutes: 12,
    summary:
      "Build a bounded single-producer, single-consumer queue with two publication edges.",
    concept:
      "Give each cursor one writer. The producer owns tail, the next free slot. The consumer owns head, the next unread slot. Equal indices mean empty. If advancing tail would reach head, the queue is full. Keeping one unused slot lets four physical slots hold three pending values.",
    example: `// Producer
slots[t] = value;
tail.store(next, std::memory_order_release);

// Consumer, after an acquire load of tail shows data
out = slots[h];
head.store((h + 1) % 4, std::memory_order_release);`,
    mechanism:
      "The producer releases tail after writing data. The consumer acquires tail before reading the slot. Equally important, the consumer releases head after reading, and the producer acquires head before reusing storage. A thread can read its own cursor with relaxed ordering. A stale peer cursor can cause a conservative full or empty result. Adding another producer breaks the single-writer invariant.",
    experiment:
      "Run the native harness with a producer and consumer. It checks sequence numbers across repeated wraps and reports whether unsigned atomics are lock-free. Compare adjacent cursors with separated cache lines. A stress run cannot prove the memory ordering correct.",
    quiz: [
      q(
        "With four slots, head = 2 and tail = 1, can the producer push?",
        [
          "Yes, three slots are free",
          "No, advancing tail would equal head",
          "Yes, head is larger",
          "Only if the value is zero",
        ],
        1,
        "The unread slots are 2, 3 and 0. Slot 1 is the reserved gap.",
      ),
      q(
        "In an SPSC ring where the consumer advances head, which publication lets the producer reuse a slot after a read?",
        [
          "The producer's own relaxed tail load",
          "A relaxed payload write",
          "The consumer releases head and the producer acquires it",
          "A compiler hint",
        ],
        2,
        "This edge orders the old read before the producer's next write to the slot.",
      ),
      q(
        "What can go wrong if two producers both load the same tail index, write a slot and then publish the new tail with a store?",
        [
          "They can select and write the same slot",
          "The buffer becomes unbounded",
          "All indices become sequentially consistent",
          "All loads start throwing",
        ],
        0,
        "A shared write cursor needs a distinct reservation protocol for multiple producers.",
      ),
    ],
    drill: {
      title: "Publish and reclaim queue slots",
      task: "Implement non-blocking push and pop for one producer and one consumer. Use three usable slots, preserve FIFO order and leave out unchanged on empty. Use acquire on the peer cursor and release for publication. Browser checks cover queue behavior only.",
      starter: `${queue}
        return false;
    }

    bool pop(int& out) {
        return false;
    }
};`,
      solution: `${queue}
        const unsigned t = tail.load(std::memory_order_relaxed);
        const unsigned next = (t + 1) % 4;
        if (next == head.load(std::memory_order_acquire)) {
            return false;
        }

        slots[t] = value;
        tail.store(next, std::memory_order_release);
        return true;
    }

    bool pop(int& out) {
        const unsigned h = head.load(std::memory_order_relaxed);
        if (h == tail.load(std::memory_order_acquire)) {
            return false;
        }

        out = slots[h];
        head.store((h + 1) % 4, std::memory_order_release);
        return true;
    }
};`,
      hint: "Check the peer cursor before touching the payload. Publish your own cursor after the payload operation.",
      setup: `    Queue q;
    int out = -1;
    auto cycles = [&] {
        for (int i = 0; i < 128; ++i) {
            if (!q.push(i) || !q.pop(out) || out != i) return false;
        }
        return true;
    };`,
      checks: [
        ["Empty preserves output", "!q.pop(out) && out == -1"],
        ["Reserved gap", "q.push(7) && q.push(8) && q.push(9) && !q.push(10)"],
        ["Reclaim first slot", "q.pop(out) && out == 7 && q.push(10)"],
        [
          "Order after wrap",
          "q.pop(out) && out == 8 && q.pop(out) && out == 9 && q.pop(out) && out == 10 && !q.pop(out)",
        ],
        ["Many wraparounds", "cycles()"],
      ],
    },
  },
];
