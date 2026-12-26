# Paranoia

Switch between **C++** and **AWS** at the top of the workspace. The tracks have separate learning paths, bookmarks, progress and general quiz rounds, with one shared study streak.

The AWS track turns the six modules in the AWS Fundamentals course notes into 12 lessons, 36 quiz questions and 12 checked scenarios. It covers cloud building blocks, networking, async architecture, caching and delivery, observability, and containers and deployment. The scenarios and paper exercises require no AWS account and do not provision anything.

Personal C++20 practice for a programmer who already knows the basics. Eleven modules pair 22 short lessons with 66 questions and 22 coding drills. Each lesson ends with an experiment to try on native hardware.

Modules 1–6 cover memory layout, ownership, containers, templates, atomics, ring buffers and latency measurement. Modules 7–11 extend those foundations.

| Module | First drill | Second drill |
| --- | --- | --- |
| Allocators | Implement aligned arena allocation | Limit a PMR vector to one allocation |
| Assembly | Translate an x86-64 LEA into C++ | Saturate an unsigned sum |
| SIMD | Update full vectors and a scalar tail | Build an unsigned comparison mask |
| Lock-free programming | Reserve slots with compare-and-exchange | Implement an SPSC queue |
| Market data | Validate decimal ticks | Maintain the best bid over 64 levels |

## Start locally

Use Python 3.12 and Node 22.12+ (also tested with Node 20.19.4). From PowerShell in the project root, run the following once.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd ci
npm.cmd run build
```

Start the server with `.venv\Scripts\python.exe app.py`. Visit [127.0.0.1:5100](http://127.0.0.1:5100) and use the random owner password in `instance/local-password.txt`. Stop the foreground server with Ctrl+C. The local password survives restarts, but local sessions expire on restart. Rebuild after editing the frontend or curriculum.

Local mode listens only on 127.0.0.1. Keep `instance/` private. It includes a plaintext local password, saved code and a SQLite database. If your checkout syncs to cloud storage, you can point `DATA_DIR` at a private local folder before starting. Never reuse this password for a hosted instance.

## Study workflow

For a mixed practice session, open **Quizzes → General quiz**. Each round draws one question from every module in the active track, shuffles the questions and answer choices, and saves your place. Six rounds cover the track’s question bank. Review missed answers and their lesson links at the end. General quiz scores stay separate from lesson completion.

For AWS, read the lesson, pass the quiz, then check your architecture decision in the scenario. For C++:

1. Start with struct padding. Predict the byte offsets before moving the price field.
2. Try each prediction before opening the explanation. After answering a quiz question, expand **Review** to reread the relevant section in place. Correct every question in a single attempt to earn the quiz step.
3. Implement the drill and run tests. Open the hint, test cases or reference solution when needed. Passing earns the drill step. Review the code for complexity, allocations and lifetime rules separately.
4. Compare with a native build. The browser runs Clang in a worker targeting wasm32-wasi. The first run downloads about 29 MB from this app. The worker times out after 60 seconds. WebAssembly results do not establish native CPU timings or multithreaded correctness.

Drafts and progress are saved to this app's server. Wait for saving to finish before closing. A stale write is rejected. Copy any unsaved changes before reloading if you see a conflict. Study streaks use your device's calendar day.

### Measure the first optimization

With MinGW g++ on Windows, run the following.

```powershell
g++ -std=c++20 -O3 -static native/layout.cpp -o instance/layout.exe
.\instance\layout.exe
```

The benchmark scans two arrays of 1,048,576 records, discards 10 warm-up timings per layout, alternates the order and reports nearest-rank p50 and p99 for 500 scans. First compare checksums, then repeat the experiment and vary the record count. Timing includes a full scan and clock overhead. Results depend on the CPU, compiler and workload.

### Inspect assembly and SIMD

From the project root on x86-64 Windows with MinGW GCC, run the following commands after the app has created the instance directory.

```powershell
g++ -std=c++20 -O3 -S -masm=intel -fopt-info-vec-optimized native/codegen.cpp -o instance/codegen.s
g++ -std=c++20 -O3 -static -DCHECK_KERNELS native/codegen.cpp -o instance/codegen.exe
.\instance\codegen.exe
```

Search the assembly for `offset`, `capped`, `saturating_add` and `adjust`. Compare the loop with `adjust_sse2`, then add `-fno-tree-vectorize` and repeat. The executable checks the results with assertions, including an unaligned start, tail cases and unsigned wraparound. It exits silently on success. Browser SIMD drills use Clang's WebAssembly intrinsics. The equivalent x86 operations use different names and instructions.

### Exercise the queue on native threads

```powershell
node --import tsx scripts/export_concurrency.ts
g++ -std=c++20 -O3 -Iinstance -pthread -static native/concurrency.cpp -o instance/concurrency.exe
.\instance\concurrency.exe
```

The export writes the two reference solutions to `instance/concurrency.hpp`. To test your own code, substitute your solutions in that generated header and recompile. Running the export again replaces local edits to the header. Four workers contend for 100,000 reservations, then one producer and one consumer exchange 500,000 sequence numbers. A successful run is evidence for this execution only. Reason about both publication edges and the platform's atomic guarantees separately.

Further reading includes the C++ draft on [monotonic resources](https://eel.is/c++draft/mem.res.monotonic.buffer.mem), [compare-and-exchange](https://eel.is/c++draft/atomics.types.operations) and [memory ordering](https://eel.is/c++draft/atomics.order), plus Microsoft's [x64 register conventions](https://learn.microsoft.com/en-us/windows-hardware/drivers/debugger/x64-architecture).

## Free hosting with Render and Neon

The repository includes a [Render Blueprint](https://render.com/docs/infrastructure-as-code) for a single Docker web service. It serves the UI, compiler assets and Flask API from one HTTPS address. For hosted storage, the app uses PostgreSQL whenever `DATABASE_URL` is set in production. Local development continues to use SQLite.

1. Push this project, including `render.yaml`, to a private GitHub repository. Keep local passwords, databases and environment files out of Git.
2. Create a dedicated empty project on [Neon Free](https://neon.com/docs/introduction/plans). In **Connect**, copy the [pooled connection string](https://neon.com/docs/connect/connection-pooling) for the project owner. Keep the TLS parameters intact.
3. Run `.venv\Scripts\python.exe scripts/password.py` locally. Choose a new password with at least 16 characters. Copy the entire printed Argon2id hash, including all dollar signs.
4. In the [Render dashboard](https://dashboard.render.com/), choose **New → Blueprint**, connect the repository, and review the proposed Free web service. Set `DATABASE_URL` to the Neon connection string and `OWNER_PASSWORD_HASH` to the hash. Enter each value without extra quotes. Keep both out of the repository.
5. Deploy and open the generated HTTPS address. The app uses Render's `RENDER_EXTERNAL_URL` to validate requests. Sign in using the password you chose. Check that progress appears on your second device after refresh. The hosted database starts empty. The local SQLite file stays on your laptop.

Stay within the providers' free limits. [Render Free](https://render.com/docs/free) sleeps after 15 idle minutes and can take about a minute to wake up. Its filesystem is temporary. The Blueprint uses no paid disk and creates no Render database. The app creates its own tables in Neon at startup. Browser compilation happens on your device.

## Alternative hosting with a persistent SQLite disk

Use a single Linux container with persistent storage behind an HTTPS reverse proxy. The Dockerfile builds the frontend, copies the compiler assets and runs Waitress as UID 10001. The container must receive the original Host header. Terminate HTTPS at the proxy and keep the application port private.

1. Run `.venv\Scripts\python.exe scripts/password.py` locally. Enter a new long password twice and store the printed Argon2id hash as the **literal** secret `OWNER_PASSWORD_HASH`. Preserve the dollar signs.
2. Build with `docker build -t paranoia:local .` or configure a Docker host to build from this directory.
3. Set `APP_ORIGIN` to the exact HTTPS origin, such as `https://study.example.com`. Leave `APP_MODE=production` and mount a persistent volume writable by UID 10001 at `/data`. The default container port is 5100. The health endpoint is `/health`.
4. Verify that a signed-out browser is redirected to login and `/api/progress` returns 401. Sign in on both devices, finish a step and refresh the second device. No signup route exists.

Production starts with a fresh database unless you migrate it. To move local progress, stop both instances and copy only `training.sqlite` to the mounted volume with the correct ownership. Back up this file with the app stopped or use SQLite's online backup API. Rotate the password by replacing the hash and restarting. Existing sessions then stop working.

## Develop and verify

- After building `paranoia:local`, run `.venv\Scripts\python.exe scripts/docker_test.py`. It creates a disposable container and anonymous volume on a loopback-only port, simulates the proxy headers, checks the owner session and progress across a restart, then removes the test resources. Add `--postgres` to test the Render configuration with a temporary PostgreSQL 15 container on an isolated Docker network. Neither test configures HTTPS or a public domain.
- `src/course/` holds typed lessons, questions and drills. Keep lesson IDs and the order of existing questions and choices stable for saved progress. Register new lessons in the relevant module.
- Teach each assessed concept with a worked example before asking about it. Point each question’s `topic` to the section that explains the answer. Check that a reader can rule out the other choices using the lesson. The test suite checks the links, while this last step needs human review.
- `src/Study.tsx`, `src/Drill.tsx` and `src/compiler.ts` implement the lesson, editor and isolated compiler. `src/progress.ts` handles saving. `app.py` owns sign-in, authorization and persistence.
- Run `npm.cmd test` with the Python virtual environment activated. It checks the course with Clang and the server using Flask's test client. Run `.venv\Scripts\python.exe scripts/browser_test.py` after building for an end-to-end check with installed Chrome and a temporary database.
- For new content, AI can propose small variations of missed questions or an alternate exercise. Review language rules, distinguish ABI assumptions from portable guarantees, then verify starter failures and solution passes. The app has no runtime AI dependency and sends no code to an AI provider.
