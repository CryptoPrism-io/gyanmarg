// Removes quizzes from the lesson content in src/data/pathways:
//   - every `quiz` property (the single question on a lesson's content, and the question arrays
//     on the mind-mastery lessons)
//   - every lesson of type 'quiz' that is a quiz shell: a quiz-style title, or under 1,000 characters of body
//   - the other lessons of type 'quiz' are full teaching lessons that were mistyped; they are kept
//     and retyped to 'concept'
// It edits the source text through the TypeScript AST, so a "quiz:" inside lesson prose is left alone.
// Re-running it on stripped files changes nothing.
//   node scripts/strip-quizzes.mts            rewrite the files
//   node scripts/strip-quizzes.mts --dry-run  report what would change
// Run `node scripts/gen-pathway-index.mts` afterwards: the index lists lessons by type.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data/pathways');
const dryRun = process.argv.includes('--dry-run');

// Replace [start, end) with `text`.
interface Edit {
  start: number;
  end: number;
  text: string;
}

function propertyName(node: ts.ObjectLiteralElementLike): string | undefined {
  const name = node.name;
  if (!name) return undefined;
  return ts.isIdentifier(name) || ts.isStringLiteralLike(name) ? name.text : undefined;
}

const QUIZ_TITLE = /quiz|assessment|checkpoint|test|review|mastery|check/i;
const SHELL_BODY_CHARS = 1000;

function stringProp(obj: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined {
  const prop = obj.properties.find((p) => propertyName(p) === name);
  return prop && ts.isPropertyAssignment(prop) ? prop.initializer : undefined;
}

function textOf(node: ts.Expression | undefined): string {
  if (!node) return '';
  return ts.isStringLiteralLike(node) ? node.text : node.getText();
}

interface QuizLesson {
  node: ts.ObjectLiteralExpression;
  type: ts.StringLiteralLike;
  isShell: boolean;
}

function asQuizLesson(node: ts.Node): QuizLesson | undefined {
  if (!ts.isObjectLiteralExpression(node) || !ts.isArrayLiteralExpression(node.parent)) return undefined;
  const type = stringProp(node, 'type');
  const content = stringProp(node, 'content');
  if (!type || !ts.isStringLiteralLike(type) || type.text !== 'quiz') return undefined;
  if (!stringProp(node, 'id') || !content || !ts.isObjectLiteralExpression(content)) return undefined;
  const body = textOf(stringProp(content, 'mainContent'));
  const isShell = body.length < SHELL_BODY_CHARS || QUIZ_TITLE.test(textOf(stringProp(node, 'title')));
  return { node, type, isShell };
}

// The node, its separating comma, and the line it leaves empty.
function removalFor(node: ts.Node, text: string): Edit {
  let start = node.getStart();
  let end = node.end;
  const after = /^\s*,/.exec(text.slice(end));
  if (after) {
    end += after[0].length;
  } else {
    const before = /,\s*$/.exec(text.slice(0, start));
    if (before) start -= before[0].length;
  }
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const restOfLine = /^[ \t]*\r?\n/.exec(text.slice(end));
  if (after && text.slice(lineStart, start).trim() === '' && restOfLine) {
    start = lineStart;
    end += restOfLine[0].length;
  }
  return { start, end, text: '' };
}

let quizBlocks = 0;
let quizLessons = 0;
let retyped = 0;
let filesChanged = 0;

for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts')).sort()) {
  const filePath = path.join(dir, file);
  const text = readFileSync(filePath, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const edits: Edit[] = [];

  const visit = (node: ts.Node): void => {
    const quizLesson = asQuizLesson(node);
    if (quizLesson?.isShell) {
      quizLessons++;
      edits.push(removalFor(node, text));
      return;
    }
    if (quizLesson) {
      retyped++;
      edits.push({ start: quizLesson.type.getStart(), end: quizLesson.type.end, text: "'concept'" });
    }
    if (ts.isObjectLiteralExpression(node)) {
      for (const prop of node.properties) {
        if (propertyName(prop) === 'quiz') {
          quizBlocks++;
          edits.push(removalFor(prop, text));
        } else {
          visit(prop);
        }
      }
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);

  if (edits.length === 0) continue;
  filesChanged++;
  let out = text;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  if (!dryRun) writeFileSync(filePath, out);
}

console.log(
  `${dryRun ? 'would remove' : 'removed'} ${quizBlocks} quiz blocks and ${quizLessons} quiz lessons, ` +
    `${dryRun ? 'would retype' : 'retyped'} ${retyped} mistyped lessons to 'concept', in ${filesChanged} files`,
);
