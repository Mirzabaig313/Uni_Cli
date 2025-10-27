# Architecture Design and Technology Stack Selection for Unified Multi-Model AI CLI (Bun + Rust Hybrid)

## Executive Summary

This document provides a comprehensive technical blueprint for the Unified Multi-Model AI CLI, which integrates AI providers (Gemini, Qwen, Claude, Codex, Droid) into a single CLI application. This architecture leverages a hybrid Rust and Bun (JavaScript/TypeScript) stack, with careful separation of responsibilities, maximizing both developer velocity and system performance. The design prioritizes maintainability, extensibility, and security in anticipation of rapid provider evolution and organic ecosystem growth.

***

## 1. System Architecture Overview

### 1.1 Layered Architecture

The architecture is organized into distinct layers, each responsible for a clear set of concerns:


| Layer | Key Components | Language | Responsibilities |
| :-- | :-- | :-- | :-- |
| CLI \& Orchestration | CLI Entry, Command Parsing | Rust | Command-line interface, entry-point, core arg parsing |
| Session Management | Session Handler, Config Loader | Rust | Manage per-provider chat session state, config I/O, SQLite |
| Integration Layer | Provider Adapters, Router | Bun (TS/JS) | Call AI providers (CLIs/APIs), manual routing, adapters |
| Presentation | Formatter, Error Handler | Bun (TS/JS) | Output formatting, user help, error display, UX polish |

**Hybrid Communication**: Rust exposes C ABI functions; Bun loads these via [bun:ffi], passing structured data and receiving processed results.[^1]

***

### 1.2 Component Diagram

- **Rust Side**
    - **CLI Entry Point**: Handles process arguments, initializes runtime
    - **Command Parser**: Uses `clap` crate for robust syntax/validation
    - **Session Manager**: Owns chat context CRUD, connects to SQLite
    - **Config Loader**: Parses YAML/TOML, exposes config via FFI
- **Bun Side**
    - **Provider Router**: Receives session/command data from Rust, decides which adapter to invoke (Gemini, Qwen, Claude, Codex, Droid)
    - **Adapters**: Each AI provider wrapped as a Bun module (API/CLI calls, credential management, standardized result packaging)
    - **Formatter/Error Handler**: Rich terminal output using `chalk`/`kleur`, user messages

***

### 1.3 Runtime and Build

- **Distribution**: Delivers as a single Rust binary + Bun runtime scripts
- **Cross-platform**: Rust compiles to Windows/macOS/Linux (single binary, no deps); Bun runs where JavaScriptCore is supported (Bun 1.0+)
- **Session Data**: Stored locally using lightweight SQLite; config in user-editable YAML/TOML

***

## 2. Technology Stack Selection

### 2.1 Rust (Core, CLI, State Management)

- **Why**:
    - Top-tier CLI compiler (`clap`, `structopt`)
    - Type-safety, memory safety, strong error handling
    - Easy binary distribution: no runtime dependency—ideal for CLI entrypoint
    - Blazing-fast startup, suitable for scripting \& automation
- **Best for**:
    - CLI entry, parsing, orchestrating
    - Session lifecycle/state
    - Persistent settings with [serde] for config files
    - FFI exposition to Bun

**Major Crates**:

- `clap`: Arg parsing
- `serde_yaml`, `serde_toml`: Config load
- `rusqlite`: SQLite driver
- `anyhow`, `thiserror`: Error handling
- `ffi-support`, `cbindgen`: FFI bindings

***

### 2.2 Bun (TypeScript/JavaScript for AI Providers, Orchestration, UX)

- **Why**:
    - Lightning-fast; much faster package manager and startup than Node.js[^2][^3]
    - Native `bun:ffi` for simple Rust integration
    - Modern, batteries included (HTTP, subprocess, path, logging)
    - Rich TypeScript tooling, async/await natively supported, hot reload for rapid prototyping
    - Easy API/CLI calling for AI providers (Gemini, Qwen, etc.)
- **Best for**:
    - Provider adapters (HTTP/API or subprocess)
    - Manual routing logic, flexible control structures
    - Terminal UI polish (`chalk`, `kleur`, tables)
    - Error handling, help content

**Key Packages**:

- `bun`, `bun:ffi`: Runtime and Rust interop
- `chalk`, `kleur`, `enquirer`: Terminal coloring/interactivity
- SDKs: `@anthropic-ai/sdk`, `openai`, native HTTP
- `better-sqlite3` (optional for direct Bun-side DB access)

***

### 2.3 FFI (Rust ↔ Bun)

- **bun:ffi**: Binds Rust functions (C ABI, `#[no_mangle] pub extern "C"`) to Bun/TS
- **Data Passing**: Strings, numbers, JSON/blobs (serialize/deserialize with serde + Bun)
- **Build**:
    - Rust: `cargo build --release --crate-type=cdylib`
    - Bun: `dlopen('libunified.so', { ... })`

***

### 2.4 SQLite + TOML/YAML

- **Why**: Lightweight, robust, no server required
- **How**:
    - `rusqlite` (Rust) for session storage, state tracking
    - `serde_yaml`, `serde_toml` for user/application config

***

## 3. Detailed Component Responsibilities

| Component | Language | Responsibilities / Notes |
| :-- | :-- | :-- |
| CLI Entry Point | Rust | Main(), spawns command, parses args |
| Command Parser | Rust | Uses `clap` to parse \& validate CLI args |
| Session Manager | Rust | Owns one-context-per-provider (MVP), CRUD for SQLite |
| Config Loader | Rust | Loads, validates user config, exposes API keys securely |
| FFI/Interop API | Both | Rust exposes provider-call functions to Bun; Bun passes requests/results |
| Provider Router | Bun | Selects adapter/code path, handles command multiplexing |
| Gemini/Qwen Adapter | Bun | API or CLI subprocess, handles prompt, output parsing |
| Claude Adapter | Bun | Anthropic SDK with API key auth |
| Codex Adapter | Bun | OpenAI SDK or CLI |
| Droid Adapter | Bun | Subprocess, wraps CLI |
| Formatter | Bun | Formats output, colorizes, table print |
| Error Handler | Bun | Centralizes user/display errors |

![Hybrid Architecture: Component distribution showing Rust handling core CLI and session management, while Bun manages provider integrations and dynamic routing.](https://ppl-ai-code-interpreter-files.s3.amazonaws.com/web/direct-files/4743bbb227c8ae6adbe1255206b2b815/82d1a269-c489-4185-b152-69632f8d0e2f/8c146f54.png)

Hybrid Architecture: Component distribution showing Rust handling core CLI and session management, while Bun manages provider integrations and dynamic routing.

***

## 4. MVP Workflow (14 Weeks)

![MVP-Focused Timeline: 14-week MVP delivery followed by 5 weeks of post-MVP enhancements including context switching and automatic routing.](https://ppl-ai-code-interpreter-files.s3.amazonaws.com/web/direct-files/4743bbb227c8ae6adbe1255206b2b815/e3e89bb8-b99f-4bbe-8d76-206b815a263e/1c349487.png)

MVP-Focused Timeline: 14-week MVP delivery followed by 5 weeks of post-MVP enhancements including context switching and automatic routing.

1. **User runs CLI (Rust):**
    - Parses args, loads config, authenticates (Rust)
    - Passes session request (incl. provider) via FFI to Bun
2. **Bun dispatches:**
    - Runs correct provider adapter, handles CLI/API
    - Returns response to Rust, which saves context history
3. **Presentation:**
    - Bun formats/prints result with rich UX
    - Errors/user help surfaced interactively

***

## 5. Security \& Credentials

- API keys and tokens handled strictly via Rust config loader
- Rust exposes only minimal session/provider context via FFI to Bun—never exposes private data or secrets unnecessarily
- Encrypted credential storage recommended via OS keychain (future: `secret-service`/`keyring` crates)
- NO logging of API keys or secrets

***

## 6. Extensibility \& Post-MVP

- *Provider adapters* in Bun: Easy to add new providers by contributing pure TS modules and a manifest
- *Session context switching*: Add after MVP, as per plan, using session context migration interface
- *Automatic routing*: Eventually handled in Bun, with Rust providing context and meta-logic
- *Plugin system*: Consider `dynamic-import` in Bun, interface/manifest validation in Rust

***

## 7. Key Trade-offs

| Factor | Rust | Bun |
| :-- | :-- | :-- |
| Performance | Best for startup/CLI core | Very fast for glue/JS integration |
| Deployment | Single binary, no deps | Needs Bun runtime (smaller, simpler than Node) |
| Type Safety | Strictest compile/checks | Good with TypeScript |
| Third-Party SDKs | Fewer (AI), sometimes outdated | Most AI providers have TS/JS SDKs |
| FFI Integration | Needs C ABI, but robust | Native, seamless |
| Dev Speed | Slower initial (Rust), but ROI | Rapid for user-facing code |


***

## 8. References (Stack Decision Rationale)

- **Bun vs Node.js**: Bun consistently outperforms Node in cold starts, package install, and CLI responsiveness[^2][^3][^4]
- **Rust for CLI Core**: [clap], rapid CLI parsing, robust binary builds, low maintenance[^5][^6]
- **FFI Pattern**: Bun docs ([bun:ffi]), community feedback, mature C ABI ecosystem for Rust[^1]
- **Session Storage**: SQLite is reliable, portable, battle-tested
- **AI SDKs**: Gemini CLI, Claude (Anthropic), OpenAI have robust TS/JS SDKs
- **Security**: Rust for secrets, OS keychain integration (future-proof)

***

## 9. Visual Architecture Summary

**Key:**

- Blue: Rust (CLI, session, parser, config)
- Orange: Bun (adapters, router, formatting, error handler)

***

## 10. MVP vs. Post-MVP Feature Table

| Feature | Scope | Complexity | User Value |
| :-- | :-- | :-- | :-- |
| Basic CLI commands | MVP | Low | Critical |
| Provider isolation (session/context) | MVP | Low | High |
| Manual provider selection | MVP | Low | Critical |
| Config file (YAML/TOML, encrypted keys) | MVP | Critical | Critical |
| Adapters for all 5 providers | MVP | Medium | Critical |
| Session history (SQLite) | MVP | Medium | High |
| Help system, documentation | MVP | Low | Critical |
| Provider switching mid-convo | Post-MVP | High | Very High |
| Auto cost-based routing | Post-MVP | High | Very High |
| Multi-model consensus, plugin system | Future | High | High |


***

## Conclusion

This architecture is modular, high-performance, and built for long-term maintainability. Rust delivers bulletproof CLI entrypoint, session, and security, while Bun maximizes development velocity for provider integration and presentation. The Bun-Rust FFI bridge is robust, with low cognitive overhead for future contributors. This is the optimal foundation for a next-generation multi-AI CLI aggregator, balancing performance, flexibility, and rapid iteration.

Please request if you require additional details such as Rust module examples, Bun FFI sample code, or architectural ADR templates.
