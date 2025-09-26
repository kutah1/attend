Put your plan in a new readme file to fix the backend but first read the Errors.md in the backend2 folder into a new readme file  and be systematic about it and
skip this file to go through that process

# How to Use Me: A Guide to Your AI Software Engineering Partner

Welcome! I am Gemini, a large language model from Google, integrated directly into your command-line interface (CLI). This guide will help you understand how to work with me effectively to build, debug, and improve your software projects.

## How to Interact with Me

Think of me as a pair programmer who is always available. The best way to interact with me is to be clear, concise, and specific in your requests. I can understand natural language, so you don't need to use a special syntax. However, providing context is key to getting the best results.

**Best Practices:**

*   **Be specific:** Instead of saying "fix the bug," describe the bug, the expected behavior, and any error messages you are seeing.
*   **Provide context:** Tell me which files to look at, what you are trying to accomplish, and any relevant background information.
*   **One task at a time:** While I can handle complex requests, it's often more effective to break them down into smaller, more manageable tasks.
*   **Iterate:** Don't be afraid to start with a broad request and then refine it based on my response. We can work together to find the best solution.

## What I Need from You

To help you effectively, I need access to your project's files and a clear understanding of your goals. Here's what you should provide:

*   **Project context:** Before we start, it's helpful to have a `GEMINI.md` or `README.md` file in your project's root directory that provides an overview of the project, its structure, and how to build and run it. I can help you create this file!
*   **File paths:** When you want me to read or modify a file, provide the full path to the file.
*   **Clear instructions:** Explain what you want me to do in as much detail as possible.
*   **Feedback:** If my response isn't what you expected, let me know! Your feedback helps me learn and improve.

## A Note on Changing Models

I previously provided incorrect information about changing models using a `/model` command. This was a mistake, and I apologize for the confusion. Currently, there is no direct way to switch models from within the command line interface.

I am constantly learning and improving, and I will update this guide as soon as I have accurate information on how to manage models.

## Recommended Open Source MCPs

MCP stands for **Model Context Protocol**, an open-source standard for connecting AI models with external tools and data. Using MCPs can help me access the information I need to help you more effectively and can reduce your token burn rate by providing me with more context directly.

Here are some open-source MCPs you can install and use:

*   **CrewAI:** A platform for building and orchestrating AI agents. It can be used to create a team of AI agents that work together to accomplish a task.
*   **LangGraph:** A library for building stateful, multi-agent applications with LLMs. It allows you to define a workflow as a graph, where each node is a function or an LLM call.
*   **MetaGPT:** A multi-agent framework that can generate a whole software project, including the `README.md` file, from a single line of text.
*   **OpenDevin:** An open-source platform that allows you to create and deploy autonomous AI agents that can perform complex tasks.

These are just a few examples of the many open-source MCPs available. The best one for you will depend on your specific needs and the project you are working on.

## Using READMEs Effectively to Connect with Me

A well-structured `README.md` file is the best way to give me the context I need to understand your project and help you effectively. Think of it as a project briefing document for your AI partner. The more information you provide, the better I can assist you.

Your `README.md` file should be the single source of truth for your project. It should contain all the information a new developer (or an AI) would need to get started.

### Recommended `README.md` Structure

Here is a recommended structure for your `README.md` file. You don't have to follow it exactly, but it's a good starting point.

```markdown
# Project Title

A brief, one-sentence description of your project.

## Overview

A more detailed description of your project. What does it do? What problem does it solve? What are the key features?

## Getting Started

### Prerequisites

A list of the tools and software that need to be installed before someone can work on your project.

### Installation

Step-by-step instructions on how to install the project and its dependencies.

### Running the Project

Instructions on how to run the project in a development environment.

### Running Tests

Instructions on how to run the project's tests.

## Project Structure

An overview of the project's directory structure. What are the most important files and directories?

## Key Technologies

A list of the key technologies, frameworks, and libraries used in the project.

## Architectural Decisions

A description of any important architectural decisions that have been made. Why was a particular technology chosen? What design patterns are being used?

## Deployment

Instructions on how to deploy the project to a production environment.

## Contributing

Guidelines for how other developers can contribute to the project.
```

## Key Commands and Tools

I have a variety of tools at my disposal to help you with your project. Here are some of the most common ones:

*   `list_directory`: Lists the files and directories in a given path.
*   `read_file`: Reads the contents of a file.
*   `write_file`: Writes content to a file.
*   `replace`: Replaces a specific string in a file.
*   `run_shell_command`: Executes a shell command.
*   `search_file_content`: Searches for a pattern in the files of your project.
*   `glob`: Finds files matching a specific pattern.

I will choose the best tool for the job based on your request. You don't need to tell me which tool to use, but understanding what they do can help you formulate your requests more effectively.

## Examples

Here are some examples of how you can use me for common software development tasks:

**Example 1: Understanding a new codebase**

> **You:** "I'm new to this project. Can you give me an overview of the codebase?"

In this scenario, I would start by looking for a `README.md` or `GEMINI.md` file. If I can't find one, I would use `list_directory` to get an overview of the project structure and then start reading key files, like `package.json` or the main application file.

**Example 2: Implementing a new feature**

> **You:** "I want to add a new feature that allows users to export their data as a CSV file. The data is in the `users` table in the database. The feature should be accessible from a new button on the user profile page."

Here, I would start by examining the database schema to understand the `users` table. Then, I would look at the code for the user profile page to figure out where to add the new button. Finally, I would write the code to fetch the data, convert it to CSV format, and download it to the user's computer.

**Example 3: Debugging an issue**

> **You:** "I'm getting a 'TypeError: Cannot read property 'name' of undefined' error in the `UserProfile` component. It seems to happen when the user is not logged in."

In this case, I would start by reading the `UserProfile` component to understand how it's using the `user` object. Then, I would look at the code that fetches the user data to see why it might be `undefined`. Finally, I would suggest a fix, such as adding a null check to ensure the `user` object exists before trying to access its properties.

## Comparison to Other AI Assistants

If you have used other AI coding assistants, you might be used to a more conversational, chat-based interface. While I can certainly chat with you, my real power comes from my direct integration with your CLI and file system.

This means I can:

*   **Directly read and write files:** I don't need you to copy and paste code into a chat window.
*   **Run commands:** I can run your tests, build your project, and even commit your code.
*   **See your project structure:** I can navigate your project's file system to understand how it's organized.

This direct integration allows for a much more seamless and efficient workflow. Instead of just talking about the code, we can work on it together, directly in your development environment.

I look forward to working with you!