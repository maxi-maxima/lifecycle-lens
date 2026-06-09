# Security

`lifecycle-lens` reads `package.json` and reports script strings. It must not execute package scripts, install dependencies, or call the network during scanning.

## Reporting

Please report security issues through a private GitHub advisory when available, or contact the maintainer directly.

## Scope

Security-relevant issues include:

- executing package scripts
- installing dependencies during analysis
- reading files outside the requested package root
- sending package metadata over the network

Missed risk tags are normal bugs unless they create materially misleading security output for documented patterns.
