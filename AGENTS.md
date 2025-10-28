# AGENTS.md - Atum AI Orchestrator CLI
**A unified interface for multiple AI provider CLIs**

---

## Project Overview

**Atum** is an AI orchestrator CLI that unifies multiple AI provider CLIs (Claude, Codex, Droid, Gemini, Qwen) into a single seamless command-line experience. Instead of switching between different CLI tools, users manage one unified session interface with persistent conversation history and automatic provider switching.

**Architecture Approach**: CLI orchestrator (subprocess wrapper) - we wrap existing proven CLI tools as subprocesses and provide unified session management on top, rather than building direct API integrations. This approach:
- Eliminates API key management
- Leverages battle-tested official CLIs
- Requires no API integration maintenance
- Provides lower risk development
- Enables graceful fallback behavior

**Current Status**: Phase 0 (PoC & Setup) ✅ Complete - 25% overall progress (35/140 tasks)

---

## ⚠️ Important Constraints

### Never Do This ❌
- Hardcode API keys or secrets in code
- Use `any` type in TypeScript
- Leave commented-out code in commits
- Skip error handling (always catch and handle)
- Modify git config or user settings
- Use interactive git flags (-i, interactive mode)
- **Commit to GitHub** without explicit user approval
- Create documentation files in root directory (use `Docs/` folder only)

### Always Do This ✅
- Check for null/undefined before access
- Handle missing provider CLIs gracefully
- Maintain backward compatibility
- Test error scenarios
- Update TypeScript types
- Verify session data persists correctly
- Support all 5 providers equally

### Configuration Precedence
1. Command-line arguments (highest priority)
2. Environment variables (`UNIFIED_*`)
3. Project config (`.atum.yaml` or `.atum.json`)
4. User config (`~/.config/atum/config.yaml`)
5. Default values (lowest priority)

---

## Core Architecture & Design Patterns

### 1. Subprocess Orchestrator Pattern
```
User Input → CLI Parser → Provider Selection → Spawn Subprocess → Capture Output → Store Session → Display
```

### 2. Adapter Pattern for Providers
Each provider gets a dedicated adapter implementing `BaseProviderAdapter`:
- Format command arguments for that specific CLI
- Parse response format
- Handle streaming (if supported)
- Replay context for provider switching

### 3. Session Management
- SQLite-based persistent storage (`data/` directory)
- Message history with provider tracking
- Session export/import functionality
- Cross-provider context replay

### 4. Provider Detection System
- Automatic detection of installed CLI tools at startup
- Version checking
- Path resolution
- Graceful degradation if CLI unavailable

### 5. Streaming Support
- Async generators for streaming output
- Real-time display without buffering
- Chunk-based processing

---

## Tech Stack & Dependencies

**Runtime**: Bun >=1.1.0 (ESNext module system)

**Language**: TypeScript (strict mode enabled)

**Testing Framework**: `bun:test` (built-in)

**Core Dependencies**:
```json
{
  "commander": "^11.1.0",      // CLI argument parsing
  "@anthropic-ai/sdk": "^0.25.0", // Claude SDK (optional, fallback)
  "openai": "^4.47.0",         // OpenAI SDK (optional, fallback)
  "chalk": "^5.3.0",           // Terminal colors
  "ora": "^7.0.1",             // Spinner animations
  "js-yaml": "^4.1.0"          // YAML config parsing
}
```

**Dev Dependencies**:
```json
{
  "typescript": "^5.4.5",
  "@types/bun": "latest",
  "@types/node": "^20.12.12",
  "eslint": "^8.57.0",
  "prettier": "^3.2.5"
}
```

---

## Project Structure

```
src/
├── cli.ts                 # Commander.js CLI entry point
├── orchestrator.ts        # ProviderOrchestrator main logic
├── session.ts             # SessionManager (SQLite interface)
├── config.ts              # ConfigManager (file + env loading)
├── logger.ts              # Structured logging
├── errors.ts              # UnifiedError & error handling
├── adapters/
│   ├── base.ts            # BaseProviderAdapter interface
│   ├── claude.ts          # Claude CLI adapter
│   ├── codex.ts           # OpenAI Codex adapter
│   ├── droid.ts           # Factory Droid adapter
│   ├── gemini.ts          # Google Gemini adapter
│   └── qwen.ts            # Alibaba Qwen adapter
├── utils/
│   ├── detector.ts        # CLI detection & availability
│   ├── subprocess.ts      # Process spawning & I/O management
│   ├── logger.ts          # Structured logging
│   └── errors.ts          # Error definitions
└── types/
    └── index.ts           # Shared type definitions

test/
├── unit/                  # Unit tests (adapters, managers)
├── integration/           # Integration tests (full workflows)
└── e2e/                   # End-to-end tests

data/                      # SQLite database location
Docs/
├── planning/
│   ├── CHECKLIST.md
│   ├── PROJECT_STATUS.md
│   └── Bun-First Implementation Plan.md
├── guides/
│   ├── CONFIGURATION.md
│   ├── DEPLOYMENT.md
│   ├── PROVIDERS.md
│   └── TROUBLESHOOTING.md
└── reference/
    └── ARCHITECTURE.md
```

---

## Coding Conventions

### TypeScript Standards
- **Strict Mode**: Required (`strict: true` in tsconfig.json)
- **Return Types**: Always explicit for functions
- **Interfaces**: Prefer interfaces over types for object shapes
- **Any**: Never use `any`, use generics or union types
- **Null Checks**: Always check for null/undefined

**Good Examples**:
```typescript
// ✅ Explicit return type
async function detectProviders(): Promise<ProviderInfo[]> {
  // ...
}

// ✅ Use interface
interface OrchestrationOptions {
  prompt: string;
  provider?: string;
}

// ✅ Explicit type in async generator
async *streamExecute(options: OrchestrationOptions): AsyncGenerator<string> {
  // ...
}
```

### Naming Conventions
- **Classes/Interfaces**: PascalCase (`ProviderOrchestrator`, `BaseProviderAdapter`)
- **Functions/Methods**: camelCase (`executePrompt`, `formatCommand`)
- **Constants**: UPPER_SNAKE_CASE (`MAX_RETRIES`, `DEFAULT_TIMEOUT`)
- **Files**: kebab-case (`claude-adapter.ts` - currently breaking this, should fix)
- **Private Methods**: Prefix with underscore (`_selectDefaultProvider`)

### Async/Await Patterns
- Always use `async/await` over `.then()` chains
- Use async generators for streaming
- Handle errors with try/catch or `.catch()`

```typescript
// ✅ Good
async function execute(options: OrchestrationOptions): Promise<string> {
  try {
    const result = await subprocess.execute(command);
    return result;
  } catch (error) {
    throw handleProviderError(error, provider);
  }
}

// ❌ Bad
function execute(options: OrchestrationOptions): Promise<string> {
  return subprocess.execute(command)
    .then(result => result)
    .catch(error => { throw error; });
}
```

### Error Handling
- Use custom `UnifiedError` class for all application errors
- Provide error type, message, and recoverable flag
- Include context metadata

```typescript
throw new UnifiedError(
  ErrorType.PROVIDER_NOT_FOUND,
  'Claude CLI not installed',
  true, // retryable
  { provider: 'claude', suggestion: 'Install claude CLI' }
);
```

### Comments & Documentation
- **JSDoc for public APIs**: Explain parameters, return type, and usage
- **Inline Comments**: Only for "why", not "what"
- **No Commented Code**: Remove before commit
- **Class/Method Comments**: Brief description + example if complex

```typescript
/**
 * Format a command for the Claude CLI
 * @param prompt User's input prompt
 * @param context Previous conversation messages (optional)
 * @returns Array of CLI arguments
 * 
 * @example
 * const args = adapter.formatCommand('Hello', context);
 * // Returns: ['chat', 'Previous conversation...\n\nHello']
 */
formatCommand(prompt: string, context?: Message[]): string[] {
  // Implementation
}
```

### Code Organization
- One class/interface per file (exception: related enums/types)
- Imports at top, exports at bottom
- Avoid circular dependencies
- Keep functions <50 lines (split if longer)

---

## Development Commands

```bash
# Development mode with live reload
bun run dev chat "Hello world"
bun run dev session list

# Build compiled binary
bun run build

# Multi-platform builds
bun run build:all

# Testing
bun test                      # All tests
bun test:unit                 # Unit tests only
bun test:integration          # Integration tests
bun test:e2e                  # End-to-end tests
bun test:watch                # Watch mode
bun test:coverage             # Coverage report

# Code quality
bun run lint                  # TypeScript type checking (tsc --noEmit)
bun run format                # Format with Prettier
bun run format:check          # Check formatting without changes
```

---

## Testing Guidelines

### Test Framework: bun:test

**Basic Structure**:
```typescript
import { describe, test, expect, beforeEach, afterEach } from 'bun:test';

describe('ProviderAdapter', () => {
  let adapter: ClaudeAdapter;
  
  beforeEach(() => {
    adapter = new ClaudeAdapter();
  });
  
  test('should format command correctly', () => {
    const args = adapter.formatCommand('Hello');
    expect(args).toContain('chat');
    expect(args).toContain('Hello');
  });
  
  test('should handle errors gracefully', async () => {
    await expect(adapter.isAvailable()).resolves.toBeDefined();
  });
});
```

### Coverage Targets
- **Unit Tests**: >80% coverage
- **Integration Tests**: Major workflows and error paths
- **E2E Tests**: Critical user journeys (chat → session → provider switch)

### Mocking Best Practices
- Mock subprocess calls (don't spawn real CLI tools in tests)
- Mock file system operations
- Use test data that's representative of real usage

```typescript
// Mock subprocess
globalThis.Bun = {
  ...Bun,
  spawn: mock(async (cmd: string) => {
    if (cmd === 'claude') {
      return { stdout: 'Mocked response' };
    }
  })
};
```

### Test Categories
1. **Unit Tests**: Individual function/class logic
2. **Integration Tests**: Multiple components together
3. **E2E Tests**: Full user workflows

---

## Adding New Providers

### Step 1: Create Adapter File
Create `src/adapters/{provider-name}.ts`:

```typescript
import type { Message } from './base';
import { BaseProviderAdapter } from './base';

export class NewProviderAdapter extends BaseProviderAdapter {
  readonly name = 'newprovider';
  readonly command = 'newprovider-cli';
  readonly supportsStreaming = true;
  readonly canReplayContext = true;

  formatCommand(prompt: string, context?: Message[]): string[] {
    // Format arguments for this provider's CLI
    return ['chat', prompt];
  }

  parseResponse(raw: string): string {
    // Parse provider's output format
    return raw.trim();
  }

  formatContextForDisplay(context: Message[]): string {
    // Format context for this provider's style
    return context
      .map(msg => `${msg.role}: ${msg.content}`)
      .join('\n');
  }

  async isAvailable(): Promise<boolean> {
    // Check if CLI is installed
    return this.subprocess.checkAvailable(this.command);
  }
}
```

### Step 2: Register in Detector
Update `src/utils/detector.ts`:
```typescript
private providers = [
  { name: 'claude', command: 'claude' },
  // ... other providers
  { name: 'newprovider', command: 'newprovider-cli' },
];
```

### Step 3: Register in Orchestrator
Update `src/orchestrator.ts`:
```typescript
this.adapters.set('newprovider', new NewProviderAdapter());
```

### Step 4: Add Tests
Create `test/unit/newprovider.test.ts` with:
- Command formatting tests
- Response parsing tests
- Context replay tests
- Availability checks

### Step 5: Update Documentation
- Update PROVIDERS.md with installation instructions
- Update README.md provider list
- Add troubleshooting tips if needed

---

## Pull Request Guidelines

### Branch Naming
```bash
feature/provider-name         # New provider
feature/session-export        # New feature
fix/issue-123-description     # Bug fix
docs/update-provider-guide    # Documentation
test/add-adapter-tests        # Testing improvements
refactor/improve-logging      # Code refactoring
```

### Conventional Commits Format
```bash
git commit -m "feat(providers): add Gemini provider adapter"
git commit -m "fix(session): resolve context replay issue"
git commit -m "docs(api): update configuration reference"
git commit -m "test(orchestrator): add end-to-end tests"
git commit -m "refactor(errors): simplify error handling"
```

**Commit Types**: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

### Pre-Commit Checklist
- [ ] All tests pass (`bun test`)
- [ ] No TypeScript errors (`bun run lint`)
- [ ] Code formatted (`bun run format`)
- [ ] Documentation updated if needed
- [ ] No hardcoded secrets or credentials
- [ ] Commit message follows convention

### PR Template
```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New provider
- [ ] New feature
- [ ] Documentation update
- [ ] Code refactoring

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests pass
- [ ] Manual testing completed

## Checklist
- [ ] Code follows style guidelines
- [ ] All tests pass
- [ ] Documentation updated
- [ ] No new TypeScript errors
```

---

## Common Implementation Patterns

### Session Management Pattern
```typescript
// Create session
const sessionId = orchestrator.createSession('project-name');

// Add messages
sessionManager.addMessage(sessionId, {
  role: 'user',
  content: prompt,
  provider: 'claude',
});

// Retrieve session
const session = sessionManager.getSession(sessionId);
```

### Error Handling Pattern
```typescript
try {
  // Main logic
} catch (error) {
  const unified = handleProviderError(error, provider);
  logger.error('Operation failed', unified);
  throw unified;
}
```

### Streaming Pattern
```typescript
async *streamResponse(options: OrchestrationOptions): AsyncGenerator<string> {
  for await (const chunk of subprocess.streamExecution(command)) {
    yield chunk;
  }
}
```

### Provider Detection Pattern
```typescript
const providers = await detector.detectAll();
const installed = providers.filter(p => p.installed);
if (installed.length === 0) {
  throw new UnifiedError(ErrorType.NO_PROVIDERS, 'No provider CLIs found');
}
```

---

## Security Considerations

### Subprocess Safety
- Always quote/escape arguments
- Never pass untrusted input directly to shell
- Use array-based argument passing (not shell strings)
- Set proper process constraints (timeout, memory limits)

### Credential Management
- Never log sensitive data
- Don't store API keys in codebase
- Rely on provider CLI's own authentication
- Clear secrets from memory when done
- Use environment variables for sensitive data

### Input Validation
- Validate session IDs (UUID format)
- Validate provider names against known list
- Sanitize prompt input before logging
- Check file paths for path traversal

### Data Protection
- SQLite stored locally (not uploaded)
- Session data accessible only to current user
- No telemetry without explicit consent
- Clear sensitive data on session delete

---

## Performance Targets

| Metric | Target | Notes |
|--------|--------|-------|
| CLI startup | <200ms | Initial process spin-up |
| Provider detection | <100ms | Checking all 5 providers |
| Session lookup | <50ms | SQLite query |
| First response | <5s | Including provider CLI spawn |
| Memory usage | <50MB | Idle state |
| Binary size | <100MB | Compiled with Bun |

### Optimization Guidelines
- Cache provider paths after detection
- Reuse child processes if possible (optional future enhancement)
- Use connection pooling for SQLite
- Stream large responses (don't buffer)
- Lazy load adapters

---

## Documentation Standards

### When to Update Docs
- Adding new provider
- Changing CLI command signature
- Adding configuration option
- Breaking change to API
- Performance improvements
- Bug fixes with user impact

### Documentation Locations
- **User Guide**: README.md
- **Architecture**: Docs/reference/ARCHITECTURE.md
- **Configuration**: Docs/guides/CONFIGURATION.md
- **Providers**: Docs/guides/PROVIDERS.md
- **Deployment**: Docs/guides/DEPLOYMENT.md
- **Troubleshooting**: Docs/guides/TROUBLESHOOTING.md
- **Contributing**: CONTRIBUTING.md

### Documentation Format
- Use Markdown with clear headings
- Include code examples for features
- Link to related documentation
- Keep it DRY (don't duplicate info)
- Update examples when code changes

---

## Key Files Reference

| File | Purpose | Notes |
|------|---------|-------|
| `src/cli.ts` | CLI entry point | Commander.js commands |
| `src/orchestrator.ts` | Main orchestration | Provider selection & execution |
| `src/session.ts` | Session management | SQLite operations |
| `src/config.ts` | Configuration | File + env loading |
| `src/adapters/base.ts` | Adapter interface | Abstract base class |
| `src/utils/detector.ts` | Provider detection | CLI availability checks |
| `src/utils/subprocess.ts` | Process management | Spawn & I/O handling |
| `src/errors.ts` | Error types | UnifiedError definitions |
| `src/logger.ts` | Logging | Structured logging |

---

## Quick Reference: Common Tasks

### Testing a Provider
```bash
# Unit test specific adapter
bun test src/adapters/claude.test.ts

# Manual test with dev command
bun run dev chat "Hello" --provider claude
```

### Debugging
```bash
# Run with verbose logging
UNIFIED_LOG_LEVEL=debug bun run dev chat "test"

# Check provider detection
bun run dev providers check

# Show loaded config
bun run dev config show
```

### Database Operations
```bash
# Sessions are stored in data/sessions.db
# Direct inspection:
sqlite3 data/sessions.db ".schema"
sqlite3 data/sessions.db "SELECT * FROM sessions;"
```

---

## Related Documentation

- [Implementation Plan](./Docs/planning/Bun-First%20Implementation%20Plan.md) - Full roadmap and architecture
- [Architecture Guide](./Docs/reference/ARCHITECTURE.md) - System design details
- [Configuration Guide](./Docs/guides/CONFIGURATION.md) - Config options reference
- [Provider Guide](./Docs/guides/PROVIDERS.md) - Provider setup instructions
- [Contributing Guide](./CONTRIBUTING.md) - Contribution guidelines
- [Checklist](./Docs/planning/CHECKLIST.md) - Development tracking

---

**Last Updated**: October 27, 2025  
**Version**: 1.0.0  
**Status**: Phase 0 Complete, Phase 1 In Progress
