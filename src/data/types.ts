export interface Section {
  number: string
  title: string
  page: number
  summary: string
  keyPoints: string[]
}

export interface CodeFile {
  filename: string
  title: string
  description: string
  code: string
  exercise?: { prompt: string; starterCode: string; hint: string; solution: string; checkCode?: string }
}

export interface QuizQuestion {
  id: string
  sectionRef: string
  page: number
  type: 'mcq' | 'code-output' | 'concept'
  prompt: string
  codeSnippet?: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface Resource {
  title: string
  url: string
  kind: 'video' | 'docs' | 'article'
  source: string
  note?: string
}

export interface Chapter {
  id: number
  track?: 'pdf' | 'applied'
  slug: string
  folderName: string
  title: string
  pageStart: number
  pageEnd: number
  summary: string
  sections: Section[]
  files: CodeFile[]
  quiz: QuizQuestion[]
  resources: Resource[]
}
