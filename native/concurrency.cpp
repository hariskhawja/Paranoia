// Generate the header with node --import tsx scripts/export_concurrency.ts
#include "concurrency.hpp"

#include <array>
#include <atomic>
#include <iostream>
#include <thread>

bool test_reservations() {
    constexpr unsigned limit = 100000;
    std::atomic<unsigned> used{0};
    std::atomic<bool> start{false};
    std::array<unsigned, 4> successes{};
    std::array<std::thread, 4> workers;

    for (unsigned i = 0; i < workers.size(); ++i) {
        workers[i] = std::thread([&, i] {
            while (!start.load(std::memory_order_acquire)) {
                std::this_thread::yield();
            }
            while (reserve(used, limit)) {
                ++successes[i];
            }
        });
    }

    start.store(true, std::memory_order_release);
    for (auto& worker : workers) {
        worker.join();
    }

    unsigned total = 0;
    for (auto count : successes) {
        total += count;
    }
    std::cout << "Unsigned atomics lock-free: " << std::boolalpha << used.is_lock_free()
              << "\nSuccessful reservations: " << total << '\n';
    return total == limit && used.load() == limit;
}

bool test_queue() {
    Queue queue;
    constexpr int messages = 500000;

    std::thread producer([&] {
        for (int value = 0; value < messages; ++value) {
            while (!queue.push(value)) {
                std::this_thread::yield();
            }
        }
    });

    bool ordered = true;
    for (int expected = 0; expected < messages; ++expected) {
        int value;
        while (!queue.pop(value)) {
            std::this_thread::yield();
        }
        if (value != expected) {
            ordered = false;
        }
    }

    producer.join();
    int extra;
    std::cout << "Messages checked: " << messages << '\n';
    return ordered && !queue.pop(extra);
}

int main() {
    if (!test_reservations() || !test_queue()) {
        std::cerr << "Concurrency check failed\n";
        return 1;
    }
    std::cout << "Concurrency checks passed\n";
}

