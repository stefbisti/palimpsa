# The tools that the scripts in this folder run. Nobody builds this file: it's
# here so that Dependabot updates the versions. `tool_image` reads them.
FROM hadolint/hadolint:v2.18.0@sha256:e4093683fae651e75680fc691340cc9c1b800f207c9f7a87e60d25658bd8ae57 AS hadolint
FROM koalaman/shellcheck:v0.12.0@sha256:58f379f5dc85dd049c9795f66706745f7cf9c8638f5149f4a5b87c0d42de4149 AS shellcheck
FROM aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36 AS trivy
