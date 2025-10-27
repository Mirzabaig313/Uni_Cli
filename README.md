# Unified AI CLI

A powerful command-line interface for interacting with multiple AI providers through a single, unified interface.

## 🚀 Features

- **Multi-Provider Support**: Gemini, Qwen, Claude, Codex (OpenAI), and Droid
- **Streaming Responses**: Real-time streaming from all providers
- **Session Management**: Persistent conversation history with SQLite
- **Smart Routing**: Cost-based, capability-based, and performance-based routing
- **Configuration Management**: Layered config (env vars → YAML → defaults)
- **Built with Bun**: Fast startup, single binary distribution

## 📋 Prerequisites

- [Bun](https://bun.sh) >= 1.1.0
- API keys for desired providers (Gemini, Claude, OpenAI, etc.)

## 🛠️ Installation

### Development Setup

```bash
# Clone the repository
git clone <repository-url>
cd unified-ai-cli

# Install dependencies
bun install

# Copy environment variables
cp .env.example .env

# Edit .env and add your API keys
nano .env

# Run in development mode
bun run dev chat "Hello, AI!"
```

### Build from Source

```bash
# Build for your platform
bun run build

# Or build for all platforms
bun run build:all

# The binary will be in dist/
./dist/unified-ai chat "Hello, AI!"
```

## 📦 Usage

### Basic Chat

```bash
# Use default provider (Gemini)
unified-ai chat "Explain quantum computing"

# Specify provider
unified-ai chat "Write a poem" --provider claude

# Stream response
unified-ai chat "Tell me a story" --stream
```

### Session Management

```bash
# Start a new session
unified-ai session new --name "My Project"

# List sessions
unified-ai session list

# Continue previous session
unified-ai session resume <session-id>
```

### Configuration

Create `.unified-ai.yaml` in your project or `~/.config/unified-ai/config.yaml`:

```yaml
providers:
  gemini:
    enabled: true
    model: gemini-2.0-flash-exp
    max_tokens: 8192
    temperature: 0.7
  
  claude:
    enabled: true
    model: claude-sonnet-4-20250514
    max_tokens: 8192

routing:
  strategy: cost-based
  prefer_free_tier: true
  fallback_order:
    - gemini
    - qwen
    - claude

session:
  auto_save: true
  history_limit: 100
```

## 🧪 Testing

```bash
# Run all tests
bun test

# Run specific test suites
bun test:unit
bun test:integration
bun test:e2e

# Watch mode
bun test:watch

# Coverage
bun test:coverage
```

## 📚 Project Status

**Current Phase**: Phase 0 - PoC & Validation  
**Status**: In Development  
**Version**: 0.1.0

See [TASK_BREAKDOWN.md](./Docs/TASK_BREAKDOWN.md) for detailed development plan.

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

## 📄 License

MIT License - see LICENSE file for details

## 🔗 Resources

- [Documentation](./Docs/)
- [Architecture Design](./Docs/Architecture%20Design%20and%20Technology%20Stack%20Selection.md)
- [Implementation Plan](./Docs/Bun-First%20Implementation%20Plan.md)
- [Task Breakdown](./Docs/TASK_BREAKDOWN.md)

---

**Note**: This project is in early development. APIs and features may change.
