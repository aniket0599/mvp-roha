#!/bin/sh
# Installs huco's Claude Code setup: subagents, /sprint command, design skills, Playwright MCP.
# Run once from anywhere:  sh setup/install-claude-config.sh
set -e
cd "$(dirname "$0")/.."

mkdir -p .claude/agents .claude/commands .claude/skills
cp setup/claude-config/agents/*.md .claude/agents/
cp setup/claude-config/commands/*.md .claude/commands/
cp -R setup/claude-config/skills/frontend-design .claude/skills/
cp setup/claude-config/mcp.json .mcp.json

if [ ! -d .claude/skills/apple-design ]; then
  git clone --depth 1 https://github.com/dickwu/apple-design-skill.git .claude/skills/apple-design
  rm -rf .claude/skills/apple-design/.git
fi

echo "Done. Installed:"
ls .claude/agents .claude/commands .claude/skills
echo ".mcp.json -> Playwright MCP"
echo "Next: open Claude Code in this folder and run  /sprint 01-community-page"
