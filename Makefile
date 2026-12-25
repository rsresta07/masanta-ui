# Shortcuts for the web app. Ctrl+C stops.
.DEFAULT_GOAL := help
.PHONY: help install dev build start check

help: ## Show this list
	@awk -F':.*## ' '/^[a-z]+:.*## /{printf "  make %-9s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install packages (first time, or after they change)
	npm install

dev: ## Start the web app on http://localhost:3000, at low priority (needs the API running)
	nice -n 10 npm run dev

build: ## Build the finished version
	nice -n 10 npm run build

start: ## Run the finished version (after make build)
	npm run start

check: ## Lint and build, to prove a change is fine
	nice -n 10 npm run lint
	nice -n 10 npm run build
