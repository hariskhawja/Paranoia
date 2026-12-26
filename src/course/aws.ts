import { question, type AwsLesson, type CourseModule } from "./model";

type Check = [prompt: string, options: string[], correct: number, why: string];
type Topic = [title: string, explanation: string, check: Check];

function lesson(
  id: string,
  title: string,
  summary: string,
  topics: [Topic, Topic, Topic],
  experiment: string,
  scenarioTitle: string,
  hint: string,
  scenario: Check,
): AwsLesson {
  return {
    id: "aws-" + id,
    title,
    summary,
    intro: summary,
    minutes: 6,
    sections: topics.map(([title, explanation], index) => ({
      id: String(index),
      title,
      blocks: [explanation],
    })),
    quiz: topics.map(([, , check], index) => question(String(index), ...check)),
    experiment,
    scenario: { title: scenarioTitle, hint, ...question("", ...scenario) },
  };
}

// AWS Fundamentals Course Notes, pp. 2–21. All practice runs offline.
export const awsModules: CourseModule[] = [
  {
    name: "Cloud building blocks",
    lessons: [
      lesson(
        "compute",
        "Compute, scaling & availability",
        "Choose between running a server and running a function, then design for failures.",
        [
          [
            "EC2 and the machine boundary",
            "An EC2 instance is a virtual machine. The AMI initializes it; the instance type sets CPU and memory; EBS provides disk-like block storage. An Elastic IP is a static public IPv4 address. AWS manages the hardware; you maintain the guest OS and application.",
            [
              "Which choice changes CPU and RAM?",
              ["AMI", "Instance type", "EBS volume", "Elastic IP"],
              1,
              "The instance type specifies the hardware configuration.",
            ],
          ],
          [
            "Availability and scaling",
            "A region contains Availability Zones (AZs). An Application Load Balancer (ALB) distributes HTTP traffic to healthy targets across AZs. Auto Scaling adjusts the number of instances. Adding instances is horizontal scaling; increasing resources on one is vertical scaling. Store shared state outside individual instances and account for dependency failures.",
            [
              "Two API instances span AZs. What can still take both offline?",
              [
                "A shared release tag",
                "Independent health checks",
                "A shared database outage",
                "A second AZ",
              ],
              2,
              "Redundant API instances do not make a failing dependency redundant.",
            ],
          ],
          [
            "Lambda and the function boundary",
            "An upload can trigger Lambda to generate a thumbnail. AWS manages the execution environment and scaling. Short intermittent jobs suit Lambda; cold starts, execution limits and reduced OS control are trade-offs.",
            [
              "Which workload best fits Lambda here?",
              [
                "A custom guest OS",
                "A short resize triggered by an upload",
                "A permanent process",
                "A manually patched VM",
              ],
              1,
              "The upload is an event and image resizing is a short unit of work.",
            ],
          ],
        ],
        "Sketch the request path to a healthy server and database. Cross out each component in turn and identify what still works.",
        "Choose a compute model",
        "Separate continuous request handling from short, intermittent work.",
        [
          "LetsCook needs OS control for its API and creates thumbnails only on uploads. What fits?",
          [
            "Run both in browsers",
            "Put the API in S3",
            "EC2 for the API; Lambda for thumbnails",
            "One continuously polling function for both",
          ],
          2,
          "EC2 meets the API’s OS requirement while Lambda reacts to uploads.",
        ],
      ),
      lesson(
        "data",
        "Storage, databases & IAM",
        "Separate disk, object and relational storage, and give workloads only the access they need.",
        [
          [
            "Choose by access pattern",
            "EBS provides an instance disk. S3 stores objects addressed by keys; prefixes are not filesystem directories. RDS provides managed SQL databases, such as PostgreSQL for users and recipes. DynamoDB suits key-based access without relational joins.",
            [
              "Where should LetsCook start for users and recipes with relational queries?",
              [
                "RDS PostgreSQL",
                "S3 prefixes",
                "EBS as the API",
                "DynamoDB regardless of queries",
              ],
              0,
              "The data’s relationships fit SQL queries and relational constraints.",
            ],
          ],
          [
            "Private files and metadata",
            "Store the image key in RDS and the bytes in S3. RDS does not resolve the key. After checking authorization, the backend can return a presigned URL that lets the browser fetch the private image directly.",
            [
              "What does the user record contain for the image?",
              [
                "A direct S3 connection",
                "Automatically fetched bytes",
                "A CDN cache entry",
                "An object key",
              ],
              3,
              "The application interprets the key and authorizes a separate object fetch.",
            ],
          ],
          [
            "Roles and policies",
            "An IAM role is an assumable identity with temporary credentials. An IAM user is an identity with credentials; a policy defines permissions. Use a workload role rather than embedded keys and scope actions to the required AWS resources.",
            [
              "Which policy fits a worker that only uploads recipe images?",
              [
                "Administrator access",
                "s3:PutObject on the recipe prefix",
                "All bucket read access",
                "A permanent key in the image",
              ],
              1,
              "Grant only the action and object scope the worker needs.",
            ],
          ],
        ],
        "Write the user-row image key, then draw the authorization response and the browser’s separate image request.",
        "Serve a private profile photo",
        "Authorize before sharing a link; keep the bytes off the API server’s response path.",
        [
          "Which design serves private photos without proxying the bytes?",
          [
            "Make the bucket public",
            "Have RDS open the object",
            "Stream a database BLOB",
            "Authorize, look up the S3 key, and return a presigned URL",
          ],
          3,
          "The browser fetches bytes from S3 after the backend grants bounded access.",
        ],
      ),
    ],
  },
  {
    name: "Networking",
    lessons: [
      lesson(
        "cidr",
        "VPCs, CIDR & route tables",
        "Plan address space and trace how traffic leaves a subnet.",
        [
          [
            "VPC and subnet boundaries",
            "A VPC is a logically isolated regional network spanning one or more AZs. Each subnet belongs to one AZ and subnet ranges cannot overlap. Plan address space for growth and avoid overlap with future connected networks.",
            [
              "How should a backend spanning two AZs allocate subnets?",
              [
                "One subnet across both AZs",
                "Two non-overlapping subnets, one per AZ",
                "Two identical CIDRs",
                "One region per subnet",
              ],
              1,
              "A subnet belongs to a single AZ, though its VPC can contain both.",
            ],
          ],
          [
            "CIDR arithmetic",
            "A /n IPv4 prefix fixes n of 32 bits. The total is 2^(32−n); five addresses are reserved in standard AWS IPv4 subnets. Thus /24 gives 251 usable addresses and /22 gives 1,019. Allocate for resources, not users. Private ranges include 10/8, 172.16/12 and 192.168/16.",
            [
              "How many usable IPs does a standard /26 AWS subnet provide?",
              ["26", "64", "59", "251"],
              2,
              "Six host bits yield 64 addresses, minus five reserved.",
            ],
          ],
          [
            "Routes and gateways",
            "A route table uses longest-prefix match. Public subnets have a route to an internet gateway; direct IPv4 internet access also requires a public address and allowed traffic. A private subnet can route outbound through a public NAT gateway, which does not forward unsolicited inbound connections. VPC endpoints can reach supported services without NAT.",
            [
              "Which matching route wins for 10.0.2.10?",
              ["10.0.0.0/16", "0.0.0.0/0", "The newest route", "Both equally"],
              0,
              "The /16 is more specific than the default route.",
            ],
          ],
        ],
        "Lay out public, backend and database /24 subnets in each of two AZs within 10.0.0.0/16.",
        "Size a private subnet",
        "Subtract reserved addresses before deciding whether the prefix fits.",
        [
          "What is the smallest listed subnet with at least 1,000 usable IPv4 addresses?",
          ["/24", "/23", "/22", "/20"],
          2,
          "/22 has 1,019 usable; /23 only has 507.",
        ],
      ),
      lesson(
        "paths",
        "Public entry points & private services",
        "Trace static delivery, API calls and permissions across tiers.",
        [
          [
            "Where the frontend runs",
            "S3 and CloudFront can deliver a React SPA’s static assets, but the JavaScript runs in the browser and calls the API separately. Server-rendered frontends execute on servers. An ALB can route frontend and API paths to different targets.",
            [
              "Where does downloaded SPA JavaScript execute?",
              ["ALB", "Browser", "RDS", "S3"],
              1,
              "The origin delivers the code; the client executes it.",
            ],
          ],
          [
            "Traffic through an ALB",
            "The browser connects to a public load balancer. The ALB makes a separate connection to a healthy private backend, which can access private RDS. The backend does not need a public IP to serve the request.",
            [
              "What connects directly to private EC2 for the API call?",
              ["The browser", "NAT", "The ALB", "RDS"],
              2,
              "The ALB accepts the public connection and opens a private one to the target.",
            ],
          ],
          [
            "Stateful security groups",
            "Allow HTTPS into the ALB, allow backend traffic from the ALB security group and PostgreSQL traffic from the backend group. Replies to allowed connections are automatically permitted. Routing determines paths; groups control connections; IAM controls AWS API actions.",
            [
              "Which source should RDS allow on 5432?",
              [
                "The internet",
                "The ALB group",
                "Any subnet",
                "The backend group",
              ],
              3,
              "Only backends need to make database connections.",
            ],
          ],
        ],
        "Trace a static asset fetch and an API call. Write the permitted source next to each private hop.",
        "Let private tasks call an external API",
        "Outbound connectivity does not require a publicly reachable task.",
        [
          "Private tasks need internet egress but must not receive direct public connections. What fits?",
          [
            "Public IPs on all tasks",
            "A route through a public NAT gateway",
            "An inbound database rule",
            "IAM permissions alone",
          ],
          1,
          "NAT allows outbound internet connections without forwarding unsolicited incoming ones.",
        ],
      ),
    ],
  },
  {
    name: "Asynchronous architecture",
    lessons: [
      lesson(
        "queue",
        "SQS, polling & delivery reliability",
        "Move long jobs off the request path without losing track of them.",
        [
          [
            "Queue the work description",
            "The API queues a job ID and S3 key and returns 202 Accepted. A worker on EC2, a container or Lambda processes the job and updates status. SQS buffers bursts and lets producers and consumers scale separately.",
            [
              "What should a video job message carry?",
              [
                "The whole video",
                "The browser socket",
                "The job ID and S3 key",
                "Worker credentials",
              ],
              2,
              "Store large inputs in S3 and send a compact reference.",
            ],
          ],
          [
            "Short and long polling",
            "Short polling can return immediately with nothing. Long polling waits for work or a bounded timeout, reducing empty calls. It is still pull-based, and bounded waits let workers retry, perform housekeeping or shut down.",
            [
              "Why does long polling reduce idle calls?",
              [
                "SQS pushes to the worker",
                "Receive can wait for a message",
                "Messages are deleted by polling",
                "Workers never call receive",
              ],
              1,
              "The outstanding receive need not return empty immediately.",
            ],
          ],
          [
            "Visibility and retry",
            "Receiving hides a message temporarily; delete only after successful processing. If a worker crashes or visibility expires, the message can be delivered again. Allow suitable visibility time, extend when needed, and route repeated failures to a dead-letter queue.",
            [
              "A worker dies before deletion. What can happen?",
              [
                "The message becomes visible again",
                "SQS marks it successful",
                "It cannot run again",
                "The producer must always send it again",
              ],
              0,
              "Visibility expires independently of whether the work succeeded.",
            ],
          ],
        ],
        "Draw a receive → crash → visibility expiry → retry timeline. Mark where a successful worker deletes the message.",
        "Accept a slow video job",
        "The browser needs a status handle, not an open connection while compression runs.",
        [
          "Compression takes a minute. How should the API respond?",
          [
            "Wait for completion",
            "Skip tracking",
            "Enqueue, return 202 and a job ID, and let a worker update status",
            "Delete the message before compressing",
          ],
          2,
          "The API accepts the job quickly and gives the client a way to check progress.",
        ],
      ),
      lesson(
        "events",
        "Retries, fan-out & API entry points",
        "Protect side effects under retries and distinguish queues from broadcasts.",
        [
          [
            "Idempotency and ordering",
            "Standard SQS offers best-effort ordering and at-least-once delivery. FIFO orders within a message group and deduplicates sends within a window; it does not guarantee exactly-once side effects. Use a stable transaction ID with a provider that enforces idempotency across concurrent attempts.",
            [
              "A worker charged the customer but crashed before deleting the job. What avoids a duplicate charge?",
              [
                "A new key on retry",
                "FIFO alone",
                "Delete before charging",
                "Reuse a provider-enforced idempotency key",
              ],
              3,
              "Deduplicate at the side effect, using the same identity on each attempt.",
            ],
          ],
          [
            "SNS fan-out and sustained demand",
            "SQS workers compete for work; SNS pushes matching events to subscribers. An SNS topic can feed separate email, inventory and shipping queues. If 80 jobs/s arrive and only 50 finish, backlog grows by 30 jobs/s until capacity or demand changes.",
            [
              "Each service needs its own copy of an order event. Which design fits?",
              [
                "One shared queue",
                "SNS and an SQS queue per service",
                "One worker that deletes first",
                "A larger database",
              ],
              1,
              "Independent queues give each service its own backlog.",
            ],
          ],
          [
            "API Gateway and ALB",
            "API Gateway manages APIs, with options for authentication and throttling, and integrates with Lambda or HTTP services. ALB routes traffic to healthy targets, commonly EC2 or ECS. Choose by primary responsibility rather than assuming they never overlap.",
            [
              "What fits throttled HTTP routes backed by Lambda?",
              ["EBS", "SNS", "API Gateway", "ElastiCache"],
              2,
              "API Gateway’s API management options and Lambda integration fit the requirements.",
            ],
          ],
        ],
        "Calculate how much backlog grows in 30 seconds at 80 arrivals and 50 completions per second. Explain why the queue alone cannot fix it.",
        "Isolate an email outage",
        "Email retries should not block a different consumer.",
        [
          "Email processing fails for ten minutes. How can shipping continue?",
          [
            "SNS fan-out to independent SQS queues",
            "Require email to finish before shipping",
            "Disable retries",
            "Send email synchronously",
          ],
          0,
          "Separate queues let each service keep its own processing schedule and retry policy.",
        ],
      ),
    ],
  },
  {
    name: "Caching & content delivery",
    lessons: [
      lesson(
        "cache",
        "ElastiCache, cache-aside & invalidation",
        "Reduce database reads without confusing cached data with durable state.",
        [
          [
            "Shared cache-aside",
            "A dictionary belongs to one process; ElastiCache gives backends a network-accessible cache. On a hit, return cached data. On a miss, read RDS and populate the cache. RDS remains the source of truth.",
            [
              "What does the app do on a cache-aside miss?",
              [
                "Treat the cache as authoritative",
                "Read RDS and populate the cache",
                "Return an empty result",
                "Have CloudFront update RDS",
              ],
              1,
              "Cache-aside fills from the source of truth on demand.",
            ],
          ],
          [
            "Hits and expected latency",
            "With sequential lookups, expected time = cache latency + miss rate × database latency. With a 0.5 ms lookup, a 20 ms database read and a 95% hit rate, the simple model gives 1.5 ms and about 500 DB reads per 10,000 requests. It ignores extra work like serialization.",
            [
              "At a 90% hit rate, how many database reads result from 1,000 lookups in this model?",
              ["10", "90", "100", "900"],
              2,
              "Ten percent miss and each miss goes to the database.",
            ],
          ],
          [
            "Expiration and eviction",
            "Update the database, invalidate the key and use a TTL as a fallback. Concurrent reads and writes can still cause staleness. Expiration is time-based, but eviction responds to memory pressure. LRU favors recently used entries, LFU favors frequently used ones, and no-eviction can reject writes.",
            [
              "Which action addresses an edited recipe that is still cached?",
              [
                "Update RDS and invalidate, keeping a TTL",
                "Change engines",
                "Add an unrelated key",
                "Increase TTL indefinitely",
              ],
              0,
              "Invalidation removes the old entry; TTL limits the lifetime of entries that remain.",
            ],
          ],
        ],
        "Hand-simulate a cold read, warm read, database edit, invalidation and another read for the same recipe.",
        "Estimate a cache’s impact",
        "Every read pays for a cache lookup; only misses pay for the database.",
        [
          "With 0.5 ms cache latency, 20 ms database latency and an 80% hit rate, what is the expected read time?",
          ["0.5 ms", "4 ms", "16.5 ms", "4.5 ms"],
          3,
          "0.5 + 0.2 × 20 = 4.5 ms.",
        ],
      ),
      lesson(
        "delivery",
        "CloudFront, cache engines & durability",
        "Choose the right cache layer and distinguish redundancy from durability.",
        [
          [
            "HTTP content at the edge",
            "CloudFront caches HTTP content closer to users. On a miss it goes through its cache hierarchy or origin, such as S3 or ALB. ElastiCache reduces backend-to-database calls instead. Do not share personalized responses across users; cache policy and authorization must maintain isolation.",
            [
              "What helps distant users load the same cacheable image?",
              [
                "RDS replica alone",
                "A local dictionary",
                "CloudFront before the origin",
                "Longer SQS visibility",
              ],
              2,
              "A nearby edge-cache hit avoids the long trip to the origin.",
            ],
          ],
          [
            "Cache engines and structures",
            "Redis OSS and Valkey offer structures such as sorted sets, counters and keys with TTL. Use them for leaderboards, rate limits or expiring codes. Memcached is simpler and lacks built-in durable persistence or replication. Choose based on required behavior.",
            [
              "Which structure maintains scores in order?",
              ["Sorted sets", "Image objects", "Log streams", "Route tables"],
              0,
              "A sorted set orders members by score.",
            ],
          ],
          [
            "Persistence vs replication",
            "Persistence writes state to durable storage, such as snapshots or append-only logs, for recovery. Replication copies changes to other servers for redundancy and read scaling. Asynchronous replication can lag or miss recent writes on failover.",
            [
              "What can happen immediately after a primary write?",
              [
                "Every replica has it already",
                "Replication saves to S3 automatically",
                "Persistence makes all reads current",
                "An asynchronous replica returns the older value",
              ],
              3,
              "Replica reads can lag behind the primary.",
            ],
          ],
        ],
        "For images, hot queries, sessions and leaderboards, name a suitable layer or structure and what happens if its contents disappear.",
        "Choose two cache layers",
        "Identify the two different network hops you want to avoid.",
        [
          "Distant users see slow public images, and backends repeat hot recipe queries. What targets both?",
          [
            "Only ElastiCache for browser images",
            "CloudFront for images and ElastiCache for application data",
            "Publicly cache all private responses",
            "CloudFront as the database",
          ],
          1,
          "CloudFront reduces client-to-origin traffic; ElastiCache reduces backend-to-database traffic.",
        ],
      ),
    ],
  },
  {
    name: "Observability",
    lessons: [
      lesson(
        "signals",
        "CloudWatch logs, metrics & traces",
        "Use each signal for a different part of the debugging problem.",
        [
          [
            "Logs explain events",
            "CloudWatch Logs groups related logs; streams carry a source’s sequence of events. EC2 application logs usually need forwarding. Use DEBUG for detail, INFO for routine events, WARNING for potential issues, ERROR for failures and CRITICAL for severe failures.",
            [
              "What can explain why one request failed?",
              [
                "Average CPU only",
                "The associated exception log",
                "The image tag alone",
                "Subnet size",
              ],
              1,
              "The exception log can show the failure and request context.",
            ],
          ],
          [
            "Metrics locate patterns",
            "Use historical trends: ALB errors and latency, RDS connections and storage, SQS depth and oldest age, Lambda errors and duration, and cache hit rate and memory. EC2 guest memory typically needs additional instrumentation. Correlation is evidence, not proof.",
            [
              "Which metric shows that queued work is waiting longer?",
              [
                "Image size",
                "Deployment tag",
                "Age of the oldest message",
                "VPC prefix",
              ],
              2,
              "Oldest age measures how long the oldest job has waited.",
            ],
          ],
          [
            "Traces locate request time",
            "A trace follows a request. A span represents an operation and its duration. X-Ray and OpenTelemetry can expose a query taking 430 ms inside a 500 ms request. That is 86% of wall time; nested spans are not necessarily additive.",
            [
              "Which signal locates the slow operation in one request?",
              [
                "Distributed trace spans",
                "S3 object size",
                "Queue name",
                "Aggregate HTTP counts alone",
              ],
              0,
              "Spans show where the request spent its time.",
            ],
          ],
        ],
        "Name one log event, one metric and one trace span to collect for a recipe request that sometimes times out.",
        "Investigate an HTTP 500 spike",
        "Locate the onset, then inspect evidence from specific failures.",
        [
          "HTTP 500s rose after release. What is the strongest investigation?",
          [
            "Assume CPU is the cause",
            "Delete old logs",
            "Compare metrics, inspect error logs and traces, and verify recovery",
            "Replace the ALB immediately",
          ],
          2,
          "Correlate the signals before changing infrastructure, then verify the fix.",
        ],
      ),
      lesson(
        "latency",
        "Tail latency, alarms & response",
        "Read percentile data and turn a symptom into a measurable response.",
        [
          [
            "Nearest-rank percentiles",
            "Sort N observations and select one-indexed rank ceil(p/100 × N). With 9,900 requests at 10 ms and 100 at 2,000 ms, mean is 29.9 ms, p99 is 10 ms and p99.9 is 2,000 ms. State the convention and report throughput alongside tail latency.",
            [
              "What is p99.5 in that example?",
              ["10 ms", "29.9 ms", "995 ms", "2,000 ms"],
              3,
              "Rank 9,950 falls in the slowest 100 requests.",
            ],
          ],
          [
            "Alarms and actions",
            "An alarm evaluates thresholds over configured periods. Sustained high CPU can notify through SNS or trigger Auto Scaling. Backlog per worker may be a stronger scaling signal for queue consumers when jobs wait despite low CPU.",
            [
              "Which metric fits workers falling behind at low CPU?",
              [
                "CPU alone",
                "Backlog per worker",
                "Number of AZs",
                "Image tag count",
              ],
              1,
              "Backlog measures outstanding work relative to processing capacity.",
            ],
          ],
          [
            "Verify after remediation",
            "Use metrics for onset, logs for failures, and traces for bottlenecks. Fix the underlying cause and compare the affected metric after rollout. An alarm clearing helps, but the original user impact should improve too.",
            [
              "What verifies a latency fix?",
              [
                "A successful build alone",
                "A smaller image",
                "Compare affected tail latency and error rate",
                "Silence the alarm",
              ],
              2,
              "Measure the user-visible symptom after release.",
            ],
          ],
        ],
        "Calculate p50, p95, p99 and p99.9 for the example. Explain why the mean hides the slow tail.",
        "Measure impact in the tail",
        "Pick a percentile whose rank lands inside the slow group.",
        [
          "In this example, 99% of requests are fast and 1% are very slow. Which summary shows the issue?",
          ["p50 alone", "p99.9 with throughput", "p95 alone", "Instance count"],
          1,
          "p99.9 reaches into the slow tail; throughput gives workload context.",
        ],
      ),
    ],
  },
  {
    name: "Containers & deployment",
    lessons: [
      lesson(
        "containers",
        "Docker, storage & ECR",
        "Trace a build from Dockerfile to running process and put durable state outside disposable containers.",
        [
          [
            "Recipe, package and running instance",
            "A Dockerfile describes the build, an image is the package, and a container is an instance. VMs have guest kernels; containers share the host kernel and use namespaces and cgroups. RUN runs at build time; CMD is the default runtime command. EXPOSE documents a port without publishing it.",
            [
              "With a host mapping of 8080:8000, which port does the host client use?",
              ["8000", "443", "8080", "Both"],
              2,
              "Port 8080 on the host forwards to port 8000 in the container.",
            ],
          ],
          [
            "Temporary and durable storage",
            "A writable layer is good for reconstructable intermediate files but is lost on container deletion. A volume can persist beyond a container and still needs backup planning. Save durable results in S3 or RDS as appropriate.",
            [
              "Where can a worker put disposable compression scratch files?",
              [
                "Writable container layer",
                "ECR",
                "Task definition",
                "A database row per scratch file",
              ],
              0,
              "Scratch data is safe to lose when a task is replaced.",
            ],
          ],
          [
            "Versioned images in ECR",
            "Build from source, tag the image by version or use an immutable digest, and push it to ECR. ECR stores images, not source or running containers. A previous known healthy version makes rollback predictable.",
            [
              "What should ECS pull from ECR?",
              [
                "A running container",
                "A versioned image",
                "A database backup by default",
                "A Git branch",
              ],
              1,
              "The registry distributes the built image used to start tasks.",
            ],
          ],
        ],
        "Trace Dockerfile → image → container. Label the step that installs dependencies and the step that starts the server.",
        "Keep replacement tasks safe",
        "Decide which artifacts need to outlive a particular task.",
        [
          "How should a video worker store scratch files and completed results?",
          [
            "Both in the writable layer",
            "Completed videos in ECR",
            "Local scratch, completed videos in S3",
            "Both in task metadata",
          ],
          2,
          "Scratch is temporary; S3 keeps finished output independent of the running task.",
        ],
      ),
      lesson(
        "ecs",
        "ECS, Fargate & delivery pipelines",
        "Understand what schedules tasks and how a validated version reaches production.",
        [
          [
            "ECS desired state",
            "An ECS cluster groups workloads and capacity. A task definition specifies image, resources, ports and roles; a task is an instance of it. A service reconciles desired and actual task count. The task role authorizes app calls; the execution role supports startup work such as image pulls.",
            [
              "An ECS service wants four tasks and one fails. What normally happens?",
              [
                "ECR runs it directly",
                "The task definition changes automatically",
                "ECS attempts to replace the failed task",
                "Desired count falls to three permanently",
              ],
              2,
              "The service tries to restore desired state subject to health and available capacity.",
            ],
          ],
          [
            "EC2 or Fargate",
            "With ECS on EC2, you manage host capacity, updates and instance types. Fargate handles the hosts; you still manage the app, task allocation and networking. Less operational overhead is not the same as less computation or guaranteed savings.",
            [
              "Which option runs ECS tasks without managing hosts?",
              [
                "ECR alone",
                "ECS with Fargate",
                "ECS with self-managed EC2 hosts",
                "RDS",
              ],
              1,
              "Fargate provides task compute while ECS handles orchestration.",
            ],
          ],
          [
            "CI/CD and rolling deployment",
            "A Git push can run tests, build and push an ECR image, update ECS, and check health and CloudWatch logs. Continuous delivery prepares the release; continuous deployment releases automatically. Rolling updates gradually replace tasks, but availability depends on capacity, health and compatibility.",
            [
              "What makes rollback to an earlier container release predictable?",
              [
                "One mutable latest tag",
                "Skip health checks",
                "Delete all previous images",
                "Retain a versioned reference to the last healthy image",
              ],
              3,
              "A stable reference identifies the image to redeploy.",
            ],
          ],
        ],
        "Outline the LetsCook capstone on paper: local container test, ECR image, Fargate service, network and IAM, health and logs, rollout, rollback and resource cleanup.",
        "Review the LetsCook architecture",
        "Start at the public entry point and add only components that meet the stated needs.",
        [
          "LetsCook needs public HTTPS, private tasks, PostgreSQL and versioned rollbacks. Which plan fits?",
          [
            "Public IPs on every task and RDS",
            "Public ALB → private ECS/Fargate → RDS, with pinned ECR images and health checks",
            "Require a queue, SNS and two caches before launch",
            "Use ECR to run the backend",
          ],
          1,
          "The ALB handles public entry, ECS runs private tasks, RDS provides durable state, and versioned images give predictable releases.",
        ],
      ),
    ],
  },
];

export const awsLessons = awsModules.flatMap(({ lessons }) => lessons);
