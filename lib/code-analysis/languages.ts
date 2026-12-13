export const languages: Record<string, string> = {
  c: "C",
  h: "C",
  cpp: "C++",
  cc: "C++",
  cxx: "C++",
  hpp: "C++",
  java: "Java",
  py: "Python",
  js: "JavaScript",
  mjs: "JavaScript",
  cjs: "JavaScript",
};
export function symbols(text: string) {
  return [
    ...text.matchAll(
      /(?:\b(?:def|function|class|struct|int|void|double|float|String|char|var|const|let|long|bool|auto)\s+[*&]*)([A-Za-z_]\w{0,60})/g,
    ),
  ]
    .map((m) => m[1])
    .slice(0, 40);
}
