{
  "general": {
    "checkpointing": {
      "enabled": true
    }
  },
  "mcpServers": {
    "browsermcp": {
      "command": "npx",
      "args": ["@browsermcp/mcp@latest"]
    },
    "browser": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-browser"]
    },
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "./"]
    },
    "git": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-git"]
    },
    "memory": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-memory"]
    },
    "figma": {
      "command": "npx",
      "args": ["-y", "figma-mcp"],
      "env": {
        "FIGMA_API_KEY": "<YOUR_API_KEY>"
      }
    },
    "openapi": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-openapi"]
    },
    "openapi-explorer": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-openapi-explorer"]
    },
    "database": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-database"],
      "env": {
        "DB_CONNECTION_STRING": "<YOUR_DATABASE_URL>"
      }
    },
    "shell": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-shell"]
    },
    "test-runner": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-jest"]
    },
    "ci-cd": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-ci-cd"],
      "env": {
        "JENKINS_TOKEN": "<YOUR_JENKINS_TOKEN>",
        "CI_URL": "<YOUR_CI_SERVER_URL>"
      }
    },
    "docker": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-docker"]
    },
    "lint": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-eslint"]
    },
    "docs": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-docs"]
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "<YOUR_GITHUB_TOKEN>"
      }
    },
    "stack-overflow": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-stackoverflow"]
    },
    "knowledge-graph": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-knowledge-graph"]
    },
    "code-explainer": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-code-explainer"]
    },
    "dependency-analyzer": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-dependency-analyzer"]
    },
    "security": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-security-scan"]
    },
    "youtube": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-youtube"],
      "env": {
        "YOUTUBE_API_KEY": "<YOUR_YOUTUBE_API_KEY>"
      }
    }
  }
}
