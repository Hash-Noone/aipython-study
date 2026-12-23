import { resourcesBySlug } from './resources'
import type { Chapter, CodeFile, QuizQuestion, Section } from './types'

export function section(number: string, title: string, page: number, summary: string, ...keyPoints: string[]): Section {
  return { number, title, page, summary, keyPoints }
}

export function file(filename: string, title: string, description: string, body: string): CodeFile {
  return { filename, title, description, code: '# Based on AIPython (Poole & Mackworth, CC BY-NC-SA 4.0)\n\n' + body.trim() + '\n' }
}

type Question = [
  sectionRef: string,
  type: QuizQuestion['type'],
  prompt: string,
  options: string[],
  correctIndex: number,
  explanation: string,
  codeSnippet?: string,
]

export function chapter(
  id: number, slug: string, title: string, pageStart: number, pageEnd: number,
  summary: string, sections: Section[], files: CodeFile[], questions: Question[],
): Chapter {
  const quiz = questions.map(([sectionRef, type, prompt, options, correctIndex, explanation, codeSnippet], index) => {
    const source = sections.find((item) => item.number === sectionRef)
    if (!source) throw new Error(`Unknown section ${sectionRef} in chapter ${id}`)
    return {
      id: `${id}-${index + 1}`, sectionRef, page: source.page, type, prompt,
      options, correctIndex, explanation, ...(codeSnippet === undefined ? {} : { codeSnippet }),
    }
  })
  return { id, slug, track: 'pdf', folderName: `${String(id).padStart(2, '0')}_${slug.replaceAll('-', '_')}`, title, pageStart, pageEnd, summary, sections, files, quiz, resources: resourcesBySlug[slug] ?? [] }
}
