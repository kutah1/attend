# Contribution Guide

This document provides guidelines for contributing to the Attendance Management System backend project.

## Table of Contents
- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Process](#development-process)
- [Coding Standards](#coding-standards)
- [Testing Guidelines](#testing-guidelines)
- [Pull Request Process](#pull-request-process)
- [Documentation Guidelines](#documentation-guidelines)

## Code of Conduct

Please review and adhere to our [Code of Conduct](CODE_OF_CONDUCT.md) to maintain a respectful and inclusive environment for all contributors.

## Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm (v6 or higher)
- Git

### Setup Development Environment

1. **Fork the repository**
   Click the "Fork" button at the top right of the GitHub repository.

2. **Clone your fork**
   ```bash
   git clone https://github.com/yourusername/attendance.git
   cd attendance/backend2
   ```

3. **Add the original repository as upstream**
   ```bash
   git remote add upstream https://github.com/original-owner/attendance.git
   ```

4. **Install dependencies**
   ```bash
   npm install
   ```

5. **Create environment file**
   Create a `.env.development` file in the root directory:
   ```
   PORT=5000
   JWT_SECRET=dev_secret
   DATABASE_PATH=:memory:
   NODE_ENV=development
   ```

6. **Start the development server**
   ```bash
   npm run dev
   ```

## Development Process

### Branching Strategy

We use a simplified Git flow with the following branches:
- `main`: Production-ready code
- `develop`: Development branch where features are integrated
- Feature branches: Created from `develop` for new features or fixes

### Branch Naming Conventions

Use the following format for branch names:
- For features: `feature/short-description`
- For bug fixes: `fix/issue-description`
- For documentation: `docs/description`
- For refactoring: `refactor/description`

Example: `feature/teacher-leaderboard`

### Commit Message Guidelines

Follow these guidelines for commit messages:
- Use the present tense ("Add feature" not "Added feature")
- Use the imperative mood ("Move cursor to..." not "Moves cursor to...")
- Limit the first line to 72 characters or less
- Reference issues and pull requests liberally after the first line

Example:
```
Add teacher leaderboard feature

- Implement leaderboard API endpoint
- Add scoring algorithm based on attendance records
- Create database table for storing points
- Add tests for the leaderboard feature

Closes #123
```

## Coding Standards

### Code Style

We use ESLint and Prettier to enforce consistent code style:

```bash
# Check code style
npm run lint

# Fix code style issues
npm run lint:fix
```

### General Guidelines

1. **Use ES6+ features** whenever possible
2. **Follow the principle of least surprise**
3. **Write self-documenting code** with clear variable and function names
4. **Keep functions short and focused** on a single responsibility
5. **Avoid deep nesting** of conditionals and loops
6. **Use meaningful error messages**
7. **Use async/await** instead of callbacks for asynchronous code

### File Organization

```
backend2/
│── controllers/   # Request handlers
│── models/        # Data access and business logic
│── routes/        # API route definitions
│── services/      # Complex operations and external services
│── middleware/    # Express middleware
│── config/        # Configuration files
│── utils/         # Utility functions
│── tests/         # Test files
```

## Testing Guidelines

### Test Structure

Every feature should be accompanied by tests:

1. **Unit tests** for utility functions and business logic
2. **Integration tests** for API endpoints
3. **E2E tests** for critical user flows

### Writing Tests

```javascript
// Example test structure
describe('Teacher Controller', () => {
  beforeEach(async () => {
    // Setup test database
  });

  describe('approveTeacher', () => {
    it('should approve a pending teacher', async () => {
      // Test logic
      expect(result.is_approved).toBe(true);
    });

    it('should return 404 for non-existent teacher', async () => {
      // Test logic
      expect(response.status).toBe(404);
    });
  });

  afterEach(async () => {
    // Clean up
  });
});
```

### Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- tests/routes/teachers.test.js

# Run tests with coverage report
npm run test:coverage
```

## Pull Request Process

1. **Update your fork** with the latest changes from upstream:
   ```bash
   git fetch upstream
   git checkout develop
   git merge upstream/develop
   ```

2. **Create a new branch** for your feature or fix:
   ```bash
   git checkout -b feature/your-feature
   ```

3. **Implement your changes** and commit them

4. **Run tests** to ensure your changes don't break existing functionality:
   ```bash
   npm test
   ```

5. **Update documentation** as needed

6. **Push your branch** to your fork:
   ```bash
   git push origin feature/your-feature
   ```

7. **Submit a pull request** to the `develop` branch of the original repository

8. **Respond to feedback** from code reviewers and make necessary changes

9. **Update your PR** by adding new commits or amending existing ones

10. Once approved, a maintainer will merge your PR

## Documentation Guidelines

### Code Documentation

- Use JSDoc comments for functions and classes:

```javascript
/**
 * Approves a teacher account
 *
 * @param {number} id - The teacher ID
 * @returns {Promise<Object>} The updated teacher object
 * @throws {NotFoundError} If the teacher does not exist
 */
async function approveTeacher(id) {
  // Implementation
}
```

### API Documentation

- Update API_DOCS.md when adding or modifying endpoints
- Include request/response examples for each endpoint
- Document all parameters and their constraints
- Include error responses and their meanings

### README and Other Documentation

- Keep the main README.md up to date with any changes to setup or usage
- Update relevant documentation files when making changes to their subjects
- Use clear, concise language and proper Markdown formatting

## Additional Resources

- [Express.js Documentation](https://expressjs.com/)
- [Jest Testing Framework](https://jestjs.io/)
- [ESLint Documentation](https://eslint.org/)
- [Conventional Commits](https://www.conventionalcommits.org/)

Thank you for contributing to the Attendance Management System!