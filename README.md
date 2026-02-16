# Cairo AI

A next-gen AI package manager for initializing, managing, and publishing AI agents, skills, and MCP tools.

## Installation

```bash
npm install -g cairo-ai
```

## Configuration

Cairo AI supports a tiered configuration system for flexibility across environments. Configuration is loaded in the following order, with later sources overriding earlier ones:

1.  **Global Config**: `~/.cairo-ai-rc` (User-level defaults)
2.  **S3 Config**: Remote configuration via AWS S3 (Environment-specific overrides)
3.  **Local Config**: `./.cairo-ai-rc` (Project-specific overrides)

*Note: The `.cairo-ai-rc` file uses the `KEY=VALUE` environment variable format (like a `.env` file).*

### S3 Configuration

You can centralize your configuration using an AWS S3 bucket. This serves as a middle layer between global defaults and local project settings.

To enable S3 configuration, set the following environment variables:

-   `CAIRO_S3_CONFIG_BUCKET`: The name of your S3 bucket.
-   `CAIRO_S3_CONFIG_KEY`: The path to the configuration JSON file within the bucket (e.g., `configs/dev-config.json`).
-   `CAIRO_S3_CONFIG_REGION`: (Optional) The AWS region of the bucket. Defaults to `us-east-1`.

#### Example

```bash
export CAIRO_S3_CONFIG_BUCKET="my-cairo-configs"
export CAIRO_S3_CONFIG_KEY="team-a/config.json"
export CAIRO_S3_CONFIG_REGION="us-west-2"

cairo --help
```

### Saving Configuration to S3

You can also save configuration back to the S3 bucket programmatically using the `ConfigManager` API.

```javascript
import { saveS3Config } from 'cairo-ai/src/config/config-manager';

await saveS3Config({
  registry: 'https://new-registry.cairo-ai.com',
  logLevel: 'debug'
});
```

*Note: The `saveS3Config` function requires the same environment variables to be set.*

### Environment Variables Reference

| Variable | Description | Meaning |
| :--- | :--- | :--- |
| `CAIRO_S3_CONFIG_BUCKET` | The name of your S3 bucket. | Used for remote configuration search and package storage. |
| `CAIRO_S3_CONFIG_REGION` | AWS region of the bucket. | Defaults to `us-east-1` if not set. |

**AWS Credentials**

Cairo AI uses the standard AWS SDK for JavaScript, so you must provide credentials when using S3 features (configuration or publishing). Common environment variables include:

-   `AWS_ACCESS_KEY_ID`
-   `AWS_SECRET_ACCESS_KEY`
-   `AWS_SESSION_TOKEN` (optional)
-   `AWS_PROFILE` (optional, to use a profile from `~/.aws/credentials`)

See the [AWS SDK Documentation](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-credentials-node.html) for more details.

## Commands

Run `cairo --help` to see the full list of available commands.

### Initialize Project (`init`)

Scaffold a new AI project with best practices baked in.

```bash
cairo init [type]
```

-   **Arguments**:
    -   `[type]` (optional): The type of project to create. One of: `agent`, `skill`, `workflow`, `integration`.
-   **Interactive Mode**: If no type is provided, an interactive prompt will guide you through the setup.

**Example:**
```bash
# Interactive setup
cairo init

# Quick setup for a skill
cairo init skill
```

### Install Package (`install`)

Install a package from a local `.tgz` file or (in future) from the registry.

```bash
cairo install <path>
```

-   **Arguments**:
    -   `<path>`: Path to a local `.tgz` package file.

**Example:**
```bash
cairo install ./my-skill-1.0.0.tgz
```

### Publish Package (`publish`)

Bundle and publish your current project to the registry or S3 bucket.

```bash
cairo publish [options]
```

-   **Options**:
    -   `--dry-run`: Simulate the publish process without uploading files. Useful for verifying the bundle contents.

**Notes**:
-   Requires `cairo login` first unless using S3 configuration.
-   If S3 environment variables are set, the package will be uploaded to the configured S3 bucket.

**Example:**
```bash
# Verify bundle contents
cairo publish --dry-run

# Publish to configured destination
cairo publish
```

### Authentication (`login`, `whoami`)

Manage your session with the Cairo AI registry.

```bash
# Login with API Token
cairo login

# Check current session status
cairo whoami
```

### Discovery (`search`, `add`)

Find and add packages to your project.

```bash
# Search for packages
cairo search "web scraper"

# Add a package by name (from registry)
cairo add web-scraper-skill
```

## Project Roadmap

### Phase 1: Core CLI Architecture
- [x] **Project Setup:** Initialize a Node.js project.
- [x] **CLI Framework:** Integrate `commander.js`.
- [x] **Config Loader:** Global, Local, and S3 configuration support.
- [x] **Logger & UI:** `chalk` and `ora` for terminal output.

### Phase 2: Scaffolding & Initialization
- [x] **The Manifest Engine:** Generate `cairo_package.json`.
- [x] **Lockfile Implementation:** Create `cairo_lock.json`.
- [x] **Template Library:** Support for `agent`, `skill`, `workflow`, and `integration`.
- [x] **Interactive Mode:** User prompts for project configuration.

### Phase 3: Registry & Distribution
- [x] **Auth Workflow:** `login`, `whoami`.
- [x] **Publish Pipeline:** `publish` (Registry & S3).
- [x] **Discovery:** `search`, `add`.
