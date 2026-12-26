.PHONY: setup test browser audit vercel

UV ?= uv
RUN = $(UV) run --project ../roslens --locked
ROSLENS_CHROMIUM ?= $(shell command -v google-chrome || command -v chromium)
export ROSLENS_CHROMIUM

setup:
	$(UV) sync --project ../roslens --locked
	npm ci --ignore-scripts --no-audit --no-fund

test:
	$(RUN) ruff check --target-version py310 --select E4,E7,E9,F,I,UP .
	$(RUN) ruff format --check .
	$(RUN) python -m unittest discover tests
	$(RUN) python boundaries.py
	$(RUN) python verify.py
	$(RUN) python launch.py
	node --test worker/*.test.mjs
	npm run format:check
	npm test

browser: test
	test -x "$(ROSLENS_CHROMIUM)"
	node portable.mjs
	@stage=$$(mktemp -d) && \
		trap 'rm -rf -- "$$stage"' EXIT && \
		(set -a && . tests/launch-production.env && $(RUN) python vercel_output.py "$$stage/prebuilt") && \
		KINATREL_TEST_PREBUILT="$$stage/prebuilt" ROSLENS_MARKETING_TEST_CAPTURES="$(CURDIR)/screenshots" npm run test:browser

audit:
	@echo Measuring offline release metadata on dedicated test origins
	test -x "$(ROSLENS_CHROMIUM)"
	npm install --prefix .audit --ignore-scripts --no-audit --no-fund --save-exact lighthouse@13.6.0 puppeteer-core@25.19.0
	$(RUN) python build.py --release-metadata --output .audit/release
	$(RUN) python -c "from pathlib import Path; from verify import verify; verify(Path('.audit/release'), release_metadata=True)"
	node tests/lighthouse.mjs .audit .audit/release index.html .audit/index.json
	node tests/lighthouse.mjs .audit .audit/release recordings.html .audit/recordings.json
	set -a && . tests/launch-production.env && $(RUN) python -c 'import launch; launch.OUT=launch.ROOT/".audit/dual"; launch.main()'
	@result=0; \
		node tests/lighthouse.mjs .audit .audit/dual/company index.html .audit/company.json || result=1; \
		node tests/lighthouse.mjs .audit .audit/dual/product index.html .audit/product.json || result=1; \
		exit "$$result"

vercel:
	$(RUN) python vercel_output.py "$(or $(OUT),.vercel-prebuilt)"
