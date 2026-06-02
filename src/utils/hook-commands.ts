export interface PlatformHookCommands {
  skillActivation: string;
  postToolUseTracker: string;
}

const UNIX_HOOK_COMMANDS: PlatformHookCommands = {
  skillActivation: '.claude/hooks/skill-activation-prompt.sh',
  postToolUseTracker: '.claude/hooks/post-tool-use-tracker.sh',
};

const WINDOWS_HOOK_COMMANDS: PlatformHookCommands = {
  skillActivation: 'node .claude/hooks/run-hook.cjs skill-activation-prompt.ts',
  postToolUseTracker: 'node .claude/hooks/run-hook.cjs post-tool-use-tracker.ts',
};

const BUILTIN_SKILL_ACTIVATION_COMMANDS = new Set([
  UNIX_HOOK_COMMANDS.skillActivation,
  WINDOWS_HOOK_COMMANDS.skillActivation,
]);

const BUILTIN_POST_TOOL_USE_COMMANDS = new Set([
  UNIX_HOOK_COMMANDS.postToolUseTracker,
  WINDOWS_HOOK_COMMANDS.postToolUseTracker,
]);

export function getPlatformHookCommands(platform = process.platform): PlatformHookCommands {
  return platform === 'win32' ? WINDOWS_HOOK_COMMANDS : UNIX_HOOK_COMMANDS;
}

export function isBuiltinSkillActivationCommand(command: unknown): command is string {
  return typeof command === 'string' && BUILTIN_SKILL_ACTIVATION_COMMANDS.has(command);
}

export function isBuiltinPostToolUseCommand(command: unknown): command is string {
  return typeof command === 'string' && BUILTIN_POST_TOOL_USE_COMMANDS.has(command);
}
