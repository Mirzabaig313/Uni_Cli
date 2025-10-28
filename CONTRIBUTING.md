# Contributing Guide
## Atum - AI Orchestrator CLI - Contribution Guidelines

**Version:** 1.0.0  
**Last Updated:** October 27, 2025

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [Development Setup](#development-setup)
3. [Code Style](#code-style)
4. [Testing](#testing)
5. [Pull Request Process](#pull-request-process)
6. [Issue Reporting](#issue-reporting)
7. [Documentation](#documentation)
8. [Community Guidelines](#community-guidelines)

---

## Getting Started

Thank you for considering contributing to Atum-CLI! We welcome contributions from everyone.

### Ways to Contribute

- 🐛 **Bug Reports:** Found a bug? Let us know!
- ✨ **Feature Requests:** Have an idea? Share it!
- 📝 **Documentation:** Improve our docs
- 💻 **Code:** Submit bug fixes or new features
- 🎨 **Design:** UI/UX improvements
- 🌍 **Translations:** Help us support more languages

### Before You Start

1. **Check existing issues** to avoid duplicates
2. **Read the Code of Conduct** (see below)
3. **Review this guide** completely
4. **Join our Discord** for questions

---

## Development Setup

### Prerequisites

- **Bun:** v1.1.38 or later
- **Node.js:** v18+ (for compatibility testing)
- **Git:** Latest version
- **VS Code:** Recommended (with ESLint + Prettier extensions)

### Fork & Clone

```bash
# Fork repository on GitHub, then:
git clone https://github.com/YOUR_USERNAME/Atum-CLI.git
cd Atum-CLI

# Add upstream remote
git remote add upstream https://github.com/Mirzabaig313/Atum-CLI.git
```

### Install Dependencies

```bash
# Install all dependencies
bun install

# Verify installation
atum --version
```

### Environment Setup

```bash
# Copy example env file
cp .env.example .env

# Add your API keys
nano .env
```

**Required for testing:**
```bash
GEMINI_API_KEY=your-key-here
ANTHROPIC_API_KEY=your-key-here
# Others optional depending on what you're testing
```

### Build & Run

```bash
# Development mode (watch for changes)
bun run dev chat "Hello"

# Build binary
bun run build

# Run tests
bun test

# Lint code
bun run lint

# Format code
bun run format

# Try the CLI
atum chat "your prompt here"
atum providers check
```

---

## Code Style

### TypeScript Guidelines

**1. Use strict TypeScript:**
```typescript
// ✅ Good
function greet(name: string): string {
  return `Hello, ${name}!`;
}

// ❌ Bad
function greet(name: any) {
  return `Hello, ${name}!`;
}
```

**2. Prefer interfaces over types for objects:**
```typescript
// ✅ Good
interface UserConfig {
  name: string;
  age: number;
}

// ❌ Bad
type UserConfig = {
  name: string;
  age: number;
}
```

**3. Use async/await over promises:**
```typescript
// ✅ Good
async function fetchData() {
  const response = await fetch(url);
  return response.json();
}

// ❌ Bad
function fetchData() {
  return fetch(url).then(r => r.json());
}
```

**4. Explicit return types for functions:**
```typescript
// ✅ Good
async function send(prompt: string): Promise<ProviderResponse> {
  // ...
}

// ❌ Bad
async function send(prompt: string) {
  // ...
}
```

### Naming Conventions

- **Classes:** PascalCase (`GeminiProvider`)
- **Functions:** camelCase (`sendMessage`)
- **Constants:** UPPER_SNAKE_CASE (`MAX_RETRIES`)
- **Interfaces:** PascalCase (`ProviderConfig`)
- **Files:** kebab-case (`rate-limiter.ts`)

### File Organization

```
src/
├── providers/          # Provider implementations
│   ├── base.ts        # Base class & interfaces
│   ├── gemini.ts      # Provider-specific
│   └── ...
├── utils/             # Utility functions
│   ├── errors.ts
│   ├── logger.ts
│   └── ...
├── types/             # Type definitions
│   └── index.ts
├── config.ts          # Configuration management
├── cli.ts             # CLI entry point
└── ...
```

### Comments

**DO:**
- Add JSDoc for public APIs
- Explain "why" not "what"
- Document complex algorithms

```typescript
/**
 * Retries a function with exponential backoff
 * @param fn Function to retry
 * @param maxRetries Maximum retry attempts
 * @returns Result of successful function call
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3
): Promise<T> {
  // Implementation...
}
```

**DON'T:**
- Add obvious comments
- Leave commented-out code
- Use inline comments excessively

```typescript
// ❌ Bad
// This function adds two numbers
function add(a: number, b: number): number {
  return a + b; // Return the sum
}
```

### Error Handling

**Always use custom error classes:**
```typescript
// ✅ Good
throw new UnifiedError(
  ErrorType.AUTHENTICATION,
  'Invalid API key',
  true, // retryable
  { provider: 'gemini' }
);

// ❌ Bad
throw new Error('Invalid API key');
```

### Async Patterns

**Prefer async generators for streaming:**
```typescript
// ✅ Good
async *stream(prompt: string): AsyncGenerator<string> {
  for await (const chunk of response) {
    yield chunk;
  }
}

// ❌ Bad
stream(prompt: string, callback: (chunk: string) => void): void {
  // callback-based streaming
}
```

---

## Testing

### Test Structure

```typescript
import { describe, test, expect, beforeEach } from 'bun:test';

describe('GeminiProvider', () => {
  let provider: GeminiProvider;
  
  beforeEach(() => {
    provider = new GeminiProvider({
      apiKey: process.env.GEMINI_API_KEY!,
      model: 'gemini-2.0-flash-exp',
      maxTokens: 100
    });
  });
  
  test('should send a message', async () => {
    const response = await provider.send('Hello');
    
    expect(response.content).toBeDefined();
    expect(response.provider).toBe('gemini');
    expect(response.tokens).toBeGreaterThan(0);
  });
  
  test('should handle invalid API key', async () => {
    const badProvider = new GeminiProvider({
      apiKey: 'invalid',
      model: 'gemini-2.0-flash-exp',
      maxTokens: 100
    });
    
    await expect(badProvider.send('Hello')).rejects.toThrow(UnifiedError);
  });
});
```

### Test Coverage

**Aim for:**
- **Unit tests:** 80%+ coverage
- **Integration tests:** Major flows
- **E2E tests:** Critical user journeys

**Run tests:**
```bash
# All tests
bun test

# Specific file
bun test src/providers/gemini.test.ts

# Watch mode
bun test --watch

# Coverage report
bun test --coverage
```

### Mocking

**Use Bun's built-in mocking:**
```typescript
import { mock } from 'bun:test';

test('should handle API errors', async () => {
  // Mock fetch
  globalThis.fetch = mock(async () => {
    return new Response(null, { status: 500 });
  });
  
  await expect(provider.send('Hello')).rejects.toThrow();
});
```

### Testing Best Practices

1. **Test behavior, not implementation**
2. **Use descriptive test names**
3. **One assertion per test** (ideally)
4. **Mock external dependencies**
5. **Clean up after tests**

---

## Pull Request Process

### 1. Create a Branch

```bash
# Update main
git checkout main
git pull upstream main

# Create feature branch
git checkout -b feature/your-feature-name

# Or bugfix branch
git checkout -b fix/issue-123-description
```

**Branch naming:**
- `feature/` - New features
- `fix/` - Bug fixes
- `docs/` - Documentation changes
- `refactor/` - Code refactoring
- `test/` - Test improvements

### 2. Make Changes

```bash
# Make your changes
# ...

# Run linter
bun run lint

# Run tests
bun test

# Format code
bun run format
```

### 3. Commit Changes

**Use conventional commits:**
```bash
# Format: <type>(<scope>): <subject>

git commit -m "feat(gemini): add streaming support"
git commit -m "fix(cli): resolve argument parsing bug"
git commit -m "docs(providers): update provider documentation"
git commit -m "test(orchestrator): add unit tests for orchestration"
```

**Types:**
- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation
- `style` - Code style (formatting)
- `refactor` - Code refactoring
- `test` - Tests
- `chore` - Maintenance

### 4. Push Changes

```bash
git push origin feature/your-feature-name
```

### 5. Open Pull Request

**On GitHub:**
1. Go to your fork
2. Click "Compare & pull request"
3. Fill out the PR template
4. Link related issues

**PR Template:**
```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Documentation update
- [ ] Refactoring

## Testing
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] Manual testing completed

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Comments added for complex code
- [ ] Documentation updated
- [ ] No new warnings
```

### 6. Code Review

- **Address feedback** promptly
- **Ask questions** if unclear
- **Be respectful** and professional
- **Update PR** as requested

### 7. Merge

Once approved:
- Maintainer will merge your PR
- Delete your branch
- Update your fork

```bash
# After merge
git checkout main
git pull upstream main
git push origin main
```

---

## Issue Reporting

### Bug Reports

**Use the bug report template:**

```markdown
**Describe the bug**
A clear description of the bug.

**To Reproduce**
Steps to reproduce:
1. Run command '...'
2. See error

**Expected behavior**
What you expected to happen.

**Actual behavior**
What actually happened.

**Environment:**
- OS: [e.g., macOS 14.0]
- Bun version: [e.g., 1.1.38]
- CLI version: [e.g., 1.0.0]

**Logs**
```
Paste relevant logs here
```

**Additional context**
Any other relevant information.
```

### Feature Requests

**Use the feature request template:**

```markdown
**Is your feature request related to a problem?**
A clear description of the problem.

**Describe the solution you'd like**
What you want to happen.

**Describe alternatives you've considered**
Other approaches you've thought about.

**Additional context**
Mock-ups, examples, etc.
```

---

## Documentation

### Documentation Standards

1. **Use Markdown** for all docs
2. **Include examples** for all features
3. **Keep it up-to-date** with code changes
4. **Use clear language** (avoid jargon)

### Documentation Structure

```
Docs/
├── API.md              # API reference
├── CONFIGURATION.md    # Config guide
├── PROVIDERS.md        # Provider docs
├── DEPLOYMENT.md       # Deployment guide
├── CONTRIBUTING.md     # This file
├── TROUBLESHOOTING.md  # Common issues
└── ARCHITECTURE.md     # System design
```

### Writing Documentation

**Good documentation:**
- Starts with overview
- Includes code examples
- Shows both basic and advanced usage
- Has troubleshooting section
- Links to related docs

**Example:**
```markdown
## Using Gemini Provider

### Basic Usage

Send a simple message:

\`\`\`bash
atum chat "Hello" --provider gemini
\`\`\`

### Advanced Usage

Stream responses with custom settings:

\`\`\`bash
atum chat "Tell a story" \\
  --provider gemini \\
  --stream
\`\`\`

### Troubleshooting

**Error: "Invalid API key"**

Check your API key...
```

---

## Community Guidelines

### License

By contributing to Atum-CLI, you agree that your contributions will be licensed under the **GNU Affero General Public License v3.0 or later (AGPL-3.0-or-later)**.

This ensures that:
- All contributions remain open source
- Users of the software have access to the source code
- The community benefits from all improvements
- Atum-CLI stays free and open forever

See [LICENSE.md](./LICENSE.md) for details.

### Code of Conduct

We are committed to providing a welcoming and inspiring community for all.

**Our Standards:**

✅ **DO:**
- Be respectful and inclusive
- Welcome newcomers
- Give constructive feedback
- Accept constructive criticism
- Focus on what's best for the community

❌ **DON'T:**
- Use sexualized language or imagery
- Troll, insult, or make derogatory comments
- Harass others publicly or privately
- Publish others' private information
- Engage in other unethical or unprofessional conduct

### Enforcement

Violations may result in:
1. **Warning:** First offense
2. **Temporary Ban:** Repeated offenses
3. **Permanent Ban:** Serious or repeated violations

**Report violations to:** conduct@atum-cli.dev

### Getting Help

**Questions?**
- 💬 **Discord:** [Join our server](https://discord.gg/atum-cli)
- 💡 **Discussions:** [GitHub Discussions](https://github.com/Mirzabaig313/Atum-CLI/discussions)
- 📧 **Email:** support@atum-cli.dev

**Found a bug?**
- 🐛 **Issues:** [GitHub Issues](https://github.com/Mirzabaig313/Atum-CLI/issues)

---

## Maintainer Guidelines

### For Maintainers

**Reviewing PRs:**
1. Check code quality
2. Verify tests pass
3. Review documentation
4. Test manually if needed
5. Provide constructive feedback
6. Merge when ready

**Merging PRs:**
- Use **"Squash and merge"** for feature branches
- Use **"Rebase and merge"** for bugfixes
- Use **"Create a merge commit"** for release branches

**Releasing:**
```bash
# Update version
npm version patch  # or minor, major

# Create git tag
git tag -a v1.0.1 -m "Release v1.0.1"

# Push with tags
git push origin main --tags

# GitHub Actions will build and release
```

---

## Recognition

### Contributors

All contributors will be:
- Listed in `CONTRIBUTORS.md`
- Mentioned in release notes
- Thanked in our README

### Hall of Fame

Outstanding contributors may receive:
- Special Discord role
- Featured in blog posts
- Invitation to maintainer team

---

## Resources

### Documentation
- [API Reference](./API.md)
- [Configuration Guide](./CONFIGURATION.md)
- [Provider Guide](./PROVIDERS.md)
- [Architecture](./ARCHITECTURE.md)

### Development
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Bun Documentation](https://bun.sh/docs)
- [Commander.js](https://github.com/tj/commander.js)

### Testing
- [Bun Test Runner](https://bun.sh/docs/cli/test)
- [Testing Best Practices](https://testingjavascript.com/)

---

## Questions?

Still have questions? We're here to help!

- 💬 [Discord Community](https://discord.gg/atum-cli)
- 💡 [GitHub Discussions](https://github.com/Mirzabaig313/Atum-CLI/discussions)
- 📧 [Email Us](mailto:support@atum-cli.dev)

---

**Thank you for contributing! 🎉**

---

**Last Updated:** October 27, 2025  
**Version:** 1.0.0
