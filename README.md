# FlameOShell

FlameOShell is a Unix-like command-line shell written in C. It runs external programs with `fork()` and `execve()`, connects two commands with a pipe, redirects input and output to files, and manages background and stopped jobs. The repository also contains the project's website: a static landing page with a browser-side demo terminal that simulates the shell. The demo does not run the C code.

Live site: https://flameoshell.vercel.app/

## Native shell

![FlameOShell demo](images/demo.gif)

### Requirements

- A POSIX system with `gcc` and `make` (built and tested on Linux). The shell uses `fork`, `execve`, `waitpid`, `setpgid`, and `tcsetpgrp`, so it does not build on native Windows. Use WSL there.

### Build

```bash
make
```

This runs `gcc -Wall -Wextra -g -std=gnu11 flameoshell.c -o flameoshell`.

### Run

```bash
./flameoshell
```

Or build and run in one step:

```bash
make run
```

### Features

- External commands are looked up in `$PATH` when the name has no `/`. Names containing `/` are run as given.
- Input redirection with `<` and output redirection with `>` (the file is truncated). Both work on a single command.
- A two-stage pipeline, `cmd1 | cmd2`. Only one pipe is supported per line.
- Background jobs with a trailing `&`, for example `sleep 10 &`. The shell prints the PID and continues.
- Job control: `Ctrl+Z` stops the foreground job and adds it to the job table. `jobs` lists the table, `bg N` resumes job N in the background, and `fg N` brings it to the foreground.
- Finished background jobs are reported as `Done` at the next prompt.
- Double quotes group arguments that contain spaces, for example `cd "my dir"`. Single quotes are not supported.

### Built-in commands

| Command | Description |
|---|---|
| `pwd` | Print the current working directory |
| `cd <dir>` | Change directory. With no argument it prints an error; it does not go to `$HOME` |
| `jobs` | List background and stopped jobs |
| `bg <n>` | Resume stopped job `n` in the background |
| `fg <n>` | Bring job `n` to the foreground |
| `exit` | Terminate remaining jobs and exit the shell |

Job numbers start at 1, as shown by `jobs`.

### Limits

- Input lines are limited to 100 characters.
- The job table holds 64 entries.
- Pipelines take exactly two commands, and redirection (`<`, `>`) is not applied to pipelines. In `cat < file | wc -l` the `<` and file name are passed to `cat` as literal arguments.
- Background jobs cannot be pipelines.
- `>>` (append) and stream redirections such as `2>` are not supported.
- Globbing and variable expansion are not supported.

### Quitting

Type `exit`, or press `Ctrl+D` at an empty prompt. `Ctrl+C` at the prompt does nothing, because the shell ignores `SIGINT` itself. It is passed to the running foreground job.

### Clean

```bash
make clean
```

Removes the `flameoshell` binary and object files.

## Make targets

Run `make help` to print this list.

| Target | What it does |
|---|---|
| `make` or `make all` | Builds the `flameoshell` binary from `flameoshell.c` (the default target) |
| `make run` | Builds the shell if needed, then runs `./flameoshell` |
| `make serve` | Serves the website folder with `python3 -m http.server 8000` on `http://127.0.0.1:8000`. Set `PORT` to change the port, for example `make serve PORT=9000` |
| `make test` | Runs `tests/site.test.js` with the Node.js built-in test runner (`node --test`) |
| `make lint` | Runs `node --check` on `script.js` and `api/fonts.js`, and `gcc -fsyntax-only` on `flameoshell.c` |
| `make clean` | Removes the `flameoshell` binary and any `*.o` files |
| `make help` | Prints the list of targets |

### Running the tests

```bash
make test
```

The tests cover the website, not the C shell. They need Node.js, and no packages need to be installed.

## Web demo

The website is static HTML, CSS, and JavaScript. Open `index.html` in a browser, or serve the folder with any static file server. The demo runs entirely in the browser against a virtual filesystem under `/home/flame`. Type `help` in the demo to list its commands.

Demo built-ins: `pwd`, `cd`, `jobs`, `bg`, `fg`, `exit`. Demo external commands: `ls`, `cat`, `echo`, `grep`, `wc`, `head`, `tail`, `sleep`, `whoami`, `true`, `false`. Web-only commands: `help`, `about`, `history`, `clear`.

The Google Fonts stylesheet and the Vercel analytics scripts load only on Vercel, through `/api/fonts` and `/_vercel/`. A local preview works without them, but it uses fallback fonts and no analytics.

## Project structure

```text
flameoshell/
├── flameoshell.c            Native shell source (single file)
├── Makefile                 Build, run, serve, test, lint, and clean targets
├── index.html               Landing page and demo terminal
├── 404.html                 Not-found page
├── script.js                Browser demo: virtual filesystem and command simulation
├── style.css                Site styles
├── api/
│   └── fonts.js             Serverless function that proxies Google Fonts through this site
├── images/
│   ├── demo.gif             Terminal recording shown at the top of this README
│   ├── og-image.png         Social preview image
│   ├── icon-192.png         App icon, 192x192
│   └── icon-512.png         App icon, 512x512
├── favicon.ico              Browser tab icon
├── apple-touch-icon.png     Home-screen icon
├── site.webmanifest         Web app manifest
├── robots.txt               Crawler rules and sitemap location
├── sitemap.xml              Sitemap with the home page
├── llms.txt                 Plain-text project summary for LLM tools
├── humans.txt               Project and site credits
├── .well-known/
│   └── security.txt         Security contact
├── vercel.json              Vercel security headers
├── package.json             npm metadata and Vercel analytics dependencies
├── package-lock.json        Locked npm dependency versions
├── .gitattributes           Marks web files as documentation for language statistics
├── .gitignore               Ignores build output and node_modules
├── LICENSE                  Apache License 2.0
└── README.md
```

## Deploy the website

The site is deployed on Vercel.

1. Import the repository in Vercel.
2. Use no build command. The site is served from the repository root.
3. Deploy. Vercel serves the static files, runs `api/fonts.js` as a serverless function, and applies the headers in `vercel.json`.

The Content Security Policy in `vercel.json` restricts scripts, styles, fonts, and connections to the site's own origin (inline scripts and `data:` images are also allowed), so any external resource must be added to that policy first.

## License

FlameOShell is licensed under the Apache License 2.0. See [`LICENSE`](LICENSE).
