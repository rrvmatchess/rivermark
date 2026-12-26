export interface SecretHit {
  ruleId: string;
  title: string;
  line: number;
}

const RULES: Array<{ ruleId: string; title: string; pattern: RegExp }> = [
  {
    ruleId: "secret-aws-key",
    title: "Possible AWS access key in an added line",
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
  },
  {
    ruleId: "secret-github-token",
    title: "Possible GitHub token in an added line",
    pattern: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  },
  {
    ruleId: "secret-slack-token",
    title: "Possible Slack token in an added line",
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  },
  {
    ruleId: "secret-stripe-key",
    title: "Possible Stripe secret key in an added line",
    pattern: /\bsk_(live|test)_[A-Za-z0-9]{16,}\b/,
  },
  {
    ruleId: "secret-private-key",
    title: "Private key block in an added line",
    pattern: /-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  },
  {
    ruleId: "secret-jwt",
    title: "Possible JWT in an added line",
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  },
  {
    ruleId: "secret-generic-assignment",
    title: "Secret-looking assignment in an added line",
    pattern:
      /\b(api[_-]?key|secret|password|passwd|token|client[_-]?secret)\b\s*[:=]\s*['"][^'"]{8,}['"]/i,
  },
];

export function findSecrets(text: string, line: number): SecretHit[] {
  const hits: SecretHit[] = [];
  for (const rule of RULES) {
    if (rule.pattern.test(text)) {
      hits.push({ ruleId: rule.ruleId, title: rule.title, line });
    }
  }
  return hits;
}
