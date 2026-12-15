# 🔥 FlameOShell

> A lightweight Unix-like shell built in C.

FlameOShell is a custom command-line shell that brings core Unix shell functionality into a small, focused C project.

It supports process management, pipes, redirection, background jobs, job control, and signal handling.

---

## 🎬 Demo

![FlameOShell demo](images/demo.gif)

A quick look at FlameOShell handling command execution, pipes, redirection, and job control (`Ctrl+Z`, `bg`, `fg`) in a real terminal.

---

## 🖥️ What is FlameOShell?

FlameOShell lets you interact with your system through a custom shell instead of using a standard shell like `bash`.

You can:

- Run programs and commands
- Run processes in the background
- Move jobs between foreground and background
- Use pipes between commands
- Redirect input and output
- Manage multiple processes
- Handle signals such as `Ctrl+C` and `Ctrl+Z`

---

## ⚡ Features

### 💻 Command Execution

Run normal Linux/Unix commands directly from FlameOShell.

```bash
ls
pwd
cat file.txt
echo Hello
```

### 🧩 Built-in Commands

| Command | Description |
|---|---|
| `pwd` | Display the current working directory |
| `cd` | Change the current directory |
| `jobs` | Display active background jobs |
| `bg` | Resume a stopped job in the background |
| `fg` | Bring a background job to the foreground |
| `exit` | Close FlameOShell |

### 🚀 Background Processes

Run programs without blocking the shell:

```bash
sleep 10 &
```

### 🎮 Job Control

Manage processes between the foreground and background:

```bash
jobs
bg
fg
```

### 📥 Input Redirection

Read input from a file:

```bash
cat < input.txt
```

### 📤 Output Redirection

Write command output to a file:

```bash
ls > output.txt
```

### 🔗 Pipes

Connect multiple commands together:

```bash
ls | grep ".c"
```

or:

```bash
cat file.txt | grep hello
```

### ⚙️ Signal Handling

FlameOShell handles common terminal signals such as:

- `Ctrl+C` — interrupt a running process
- `Ctrl+Z` — stop a running process

---

## 🧪 Try It Out

### 1. Clone the repository

```bash
git clone https://github.com/raynerdcunha/flameoshell.git
cd flameoshell
```

### 2. Build FlameOShell

```bash
make
```

### 3. Start the shell

```bash
./flameoshell
```

You should now be inside FlameOShell.

Try:

```bash
pwd
ls
echo Hello
ls | grep ".c"
```

---

## 🚪 Closing FlameOShell

When you're finished, run:

```bash
exit
```

You can also use:

```text
Ctrl+C
```

depending on what is currently running.

---

## 🧹 Clean the Build

To remove the compiled executable:

```bash
make clean
```

Then rebuild whenever you want:

```bash
make
```

---

## 🧩 How It Works

At a high level, FlameOShell follows the basic shell workflow:

```text
User Input
    ↓
Parse Command
    ↓
Check Built-in Commands
    ↓
Create Processes
    ↓
Set Up Pipes / Redirection
    ↓
Execute Program
    ↓
Manage Foreground / Background Job
    ↓
Return to Shell
```

---

## 🛠️ Under the Hood

FlameOShell uses several Unix/Linux system calls and concepts, including:

- `fork()` — create processes
- `execve()` — execute programs
- `waitpid()` — wait for processes
- `pipe()` — create communication channels
- `open()` — access files
- `dup()` / `dup2()` — redirect file descriptors
- `kill()` — send signals to processes
- `sigaction()` — handle signals
- `setpgid()` — manage process groups

---

## 🗂️ Project Structure

The C shell and its `Makefile` sit at the root. The web version sits next to them, with every image in `images/`.

```text
flameoshell/
├── flameoshell.c            # The C source for the shell
├── Makefile                 # Build rules: make and make clean
├── index.html               # Web version: the interactive terminal page
├── 404.html                 # Web version: not-found page
├── script.js                # Web version: the terminal simulation
├── style.css                # Web version: styling
├── api/
│   └── fonts.js             # Serverless function that proxies the Google Fonts stylesheet
├── images/
│   ├── demo.gif             # Terminal demo shown in this README
│   ├── og-image.png         # Social preview image
│   ├── icon-192.png         # App icon, 192x192
│   └── icon-512.png         # App icon, 512x512
├── favicon.ico              # Browser tab icon
├── apple-touch-icon.png     # Home-screen icon
├── site.webmanifest         # Web app manifest
├── robots.txt, sitemap.xml  # Crawler rules and sitemap
├── llms.txt, humans.txt     # Plain-text summaries of the site and its author
├── .well-known/
│   └── security.txt         # How to report a security problem
├── vercel.json              # Vercel deployment configuration and security headers
├── .gitattributes           # Keeps the web files out of the language statistics
├── .gitignore               # Files Git should not track
└── LICENSE                  # Apache License 2.0
```

---

## 🌐 Web Version

Try the interactive browser-based demo of FlameOShell:

👉 **[Launch FlameOShell](https://flameoshell.vercel.app/)**

The web version provides a browser-side simulation of FlameOShell with:

- 🖥️ Interactive terminal
- 📁 Virtual filesystem
- 🔗 Pipes
- 📥 Input redirection
- 📤 Output redirection
- 🚀 Background jobs
- 🎮 Job control

> The web demo simulates the native shell experience in the browser. The native implementation remains the actual C shell.

---

## 🍴 Fork & Run

Want your own copy?

```bash
git clone https://github.com/raynerdcunha/flameoshell.git
cd flameoshell
make
./flameoshell
```

To check the website files, run `make test` (needs Node.js 18 or newer; no dependencies).

Or fork the repository and build your own version of FlameOShell.

---

## 🤝 Contributions

Ideas, improvements, and experiments are welcome.

Feel free to fork the project, make changes, and open a pull request.

---

## 📄 License

This project is licensed under the **Apache License 2.0**.

See the [`LICENSE`](LICENSE) file for details.

---

<p align="center">
  🔥 <strong>FlameOShell</strong> — small shell, big Unix energy.
</p>
