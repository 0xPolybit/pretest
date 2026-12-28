/** What Pretest runs on Windows. Matches `src-tauri/src/languages.rs`; a test checks the list. */
export const COMMANDS = [
  { id: "cpp17", name: "C++17", steps: ["g++ -std=c++17 -O2 -Wl,--stack=268435456 main.cpp -o main.exe", "main.exe"] },
  { id: "cpp20", name: "C++20", steps: ["g++ -std=c++20 -O2 -Wl,--stack=268435456 main.cpp -o main.exe", "main.exe"] },
  { id: "c11", name: "C11", steps: ["gcc -std=c11 -O2 -Wl,--stack=268435456 main.c -o main.exe -lm", "main.exe"] },
  { id: "java", name: "Java", steps: ["javac -encoding UTF-8 Main.java", "java -Xss64m -cp . Main"] },
  { id: "python", name: "Python 3", steps: ["py main.py"] },
  { id: "pypy", name: "PyPy 3", steps: ["pypy3 main.py"] },
  { id: "rust", name: "Rust", steps: ["rustc --edition=2021 -O main.rs -o main.exe", "main.exe"] },
  { id: "go", name: "Go", steps: ["go build -o main.exe main.go", "main.exe"] },
  { id: "javascript", name: "JavaScript", steps: ["node main.js"] },
  { id: "kotlin", name: "Kotlin", steps: ["kotlinc main.kt -include-runtime -d main.jar", "java -Xss64m -jar main.jar"] },
  { id: "csharp", name: "C#", steps: ["csc /nologo /optimize /out:main.exe main.cs", "main.exe"] },
  { id: "php", name: "PHP", steps: ["php main.php"] },
  { id: "ruby", name: "Ruby", steps: ["ruby main.rb"] },
  { id: "perl", name: "Perl", steps: ["perl main.pl"] },
  { id: "scala", name: "Scala", steps: ["scalac Main.scala", "scala -cp . Main"] },
];
