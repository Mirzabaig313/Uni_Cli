# Atum - AI Orchestrator CLI

**Atum** - A powerful AI orchestrator that unifies multiple AI provider CLIs (Claude, Codex, Droid, Gemini, Qwen) into one seamless command-line experience.

**Instead of managing multiple CLI tools separately, use Atum to:**
- Switch between providers without re-typing context
- Maintain persistent conversation history across all providers
- Get the best of each tool in one interface
- Seamlessly continue conversations with different AI models

## 🚀 Features

- **Multi-Provider Support**: Wraps official CLIs for Claude, Codex (OpenAI), Droid (Factory), Gemini (Google), and Qwen (Alibaba)
- **Unified Session Management**: Persistent conversation history with SQLite
- **Provider Switching**: Continue conversations with different providers mid-session
- **Streaming Support**: Real-time output streaming for supported providers
- **Context Replay**: Automatic context formatting when switching providers
- **Built with Bun**: Fast startup, single binary distribution
- **Graceful Fallback**: Works with whatever provider CLIs are installed

## 📋 Prerequisites

- [Bun](https://bun.sh) >= 1.1.0
- At least one AI provider CLI installed:
  - **Claude**: Anthropic's official `claude` CLI
  - **Codex**: `npm install -g @openai/codex` or `brew install codex`
  - **Droid**: Factory.ai's `droid` CLI
  - **Gemini**: `npm install -g @google/gemini-cli`
  - **Qwen**: `npm install -g @qwen-code/qwen-code`

## 🛠️ Installation

### Development Setup

```bash
# Clone the repository
git clone https://github.com/Mirzabaig313/Atum-CLI.git
cd Atum-CLI

# Install dependencies
bun install

# Install at least one provider CLI (see Prerequisites above)

# Check available providers
bun run dev providers check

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
# Use default provider
atum chat "Explain quantum computing"

# Specify provider
atum chat "Write a Python function" --provider codex

# Stream response (if provider supports it)
atum chat "Tell me a story" --stream
```

### Session Management

```bash
# Create a new session
atum session new --name "my-project"

# List all sessions
atum session list

# Chat within a session
atum chat "How do I structure a REST API?" --session my-project

# Continue the same conversation
atum chat "Now add authentication" --session my-project

# Switch provider mid-conversation
atum chat "Explain that differently" --session my-project --provider gemini

# Delete session
atum session delete my-project
```

### Provider Management

```bash
# Check which provider CLIs are installed
atum providers check

# List available providers
atum providers list

# Set default provider
atum config set default-provider gemini

# View configuration
atum config show
```

### Configuration

Create `~/.config/atum/config.yaml` or `.atum.yaml` in your project:

```yaml
routing:
  defaultProvider: claude
  strategy: manual  # or cost-based, capability-based

providers:
  claude:
    enabled: true
    priority: 1
  codex:
    enabled: true
    priority: 2
  gemini:
    enabled: true
    priority: 3
  qwen:
    enabled: true
    priority: 4
  droid:
    enabled: true
    priority: 5

session:
  autoSave: true
  maxHistory: 100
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

## 🏗️ Architecture

This is a **CLI orchestrator**, not an API wrapper. Instead of making HTTP calls to provider APIs, we:

1. **Detect** installed provider CLIs
2. **Spawn** the appropriate CLI as a subprocess
3. **Capture** and stream output
4. **Store** conversations in unified SQLite database
5. **Replay** context when switching providers

**Benefits:**
- No API key management (authentication handled by individual CLIs)
- Works offline with local CLI tools
- Lower maintenance (rely on official CLI stability)
- No rate limiting conflicts
- Flexible and composable

See [Architecture Guide](./Docs/planning/Bun-First%20Implementation%20Plan.md) for detailed system design.

## 📚 Project Status

**Current Phase**: Phase 0 - PoC & Setup  
**Status**: In Development  
**Version**: 0.1.0  
**Timeline**: 19 weeks to v1.0

See [Implementation Plan](./Docs/planning/Bun-First%20Implementation%20Plan.md) for roadmap.

## 📂 Documentation

- [Implementation Plan](./Docs/planning/Bun-First%20Implementation%20Plan.md) - Full architecture and timeline
- [Provider Guide](./Docs/) - How to set up each provider CLI
- [Configuration Reference](./Docs/) - All configuration options

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before submitting PRs.

## 📄 License

GNU Affero General Public License v3.0 - see LICENSE file for details

---

**Note**: This project is in early development. Architecture and features may evolve.
