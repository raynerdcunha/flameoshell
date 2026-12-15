CC     := gcc
CFLAGS := -Wall -Wextra -g -std=gnu11
TARGET := flameoshell
SRC    := flameoshell.c
NODE   := node
PYTHON := python3
PORT   := 8000

.PHONY: all run clean help serve test lint

all: $(TARGET)

$(TARGET): $(SRC)
	$(CC) $(CFLAGS) $(SRC) -o $(TARGET)

run: $(TARGET)
	./$(TARGET)

help:
	@echo "Targets:"
	@echo "  make         Build the flameoshell C shell (default, same as all)"
	@echo "  make run     Build and start the C shell"
	@echo "  make serve   Serve the website at http://127.0.0.1:$(PORT) (PORT=$(PORT))"
	@echo "  make test    Run the website test suite (Node.js built-in test runner)"
	@echo "  make lint    Syntax-check the website JavaScript and the C source"
	@echo "  make clean   Remove the built shell and object files"
	@echo "  make help    Show this list"

serve:
	$(PYTHON) -m http.server $(PORT) --bind 127.0.0.1 --directory .

test:
	$(NODE) --test tests/site.test.js

lint:
	$(NODE) --check script.js
	$(NODE) --check api/fonts.js
	$(CC) $(CFLAGS) -fsyntax-only $(SRC)

clean:
	rm -f $(TARGET) *.o
