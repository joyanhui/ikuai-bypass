#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "${SCRIPT_DIR}")"
cd "${PROJECT_ROOT}"

TARGET="${1:-x86_64-unknown-linux-musl}"
TOOLCHAIN="nightly-2027-01-01"
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-4}"

if ! command -v zig >/dev/null 2>&1; then
    echo "Error: zig not found. Enter the devShell first: nix develop" >&2
    exit 1
fi

if ! rustup toolchain list | grep -q "^${TOOLCHAIN}"; then
    echo "Error: Rust toolchain ${TOOLCHAIN} not installed." >&2
    echo "Install it with: rustup toolchain install ${TOOLCHAIN}" >&2
    exit 1
fi

RUSTC_VERSION="$(rustup run "${TOOLCHAIN}" rustc --version)"
case "${RUSTC_VERSION}" in
    *nightly*) ;;
    *)
        echo "Error: expected nightly Rust, got: ${RUSTC_VERSION}" >&2
        exit 1
        ;;
esac
echo "Rust: ${RUSTC_VERSION}"
echo "Zig: $(zig version)"
echo "Target: ${TARGET}"

if ! rustup target list --installed --toolchain "${TOOLCHAIN}" | grep -qx "${TARGET}"; then
    rustup target add --toolchain "${TOOLCHAIN}" "${TARGET}"
fi

if [ "${SKIP_FRONTEND:-0}" != "1" ]; then
    if [ ! -d frontends/app/node_modules ]; then
        (cd frontends/app && bun install --frozen-lockfile)
    fi
    bash apps/gui/scripts/sync-icons.sh web-only
    (cd frontends/app && bun run build)
    test -f frontends/app/dist/index.html
fi

case "${TARGET}" in
    x86_64-unknown-linux-musl) ZIG_TARGET="x86_64-linux-musl" ;;
    aarch64-unknown-linux-musl) ZIG_TARGET="aarch64-linux-musl" ;;
    i686-unknown-linux-musl) ZIG_TARGET="x86-linux-musl" ;;
    armv7-unknown-linux-musleabihf) ZIG_TARGET="arm-linux-musleabihf" ;;
    arm-unknown-linux-musleabi) ZIG_TARGET="arm-linux-musleabi" ;;
    armv5te-unknown-linux-musleabi) ZIG_TARGET="arm-linux-musleabi" ;;
    riscv64gc-unknown-linux-musl) ZIG_TARGET="riscv64-linux-musl" ;;
    powerpc64le-unknown-linux-gnu) ZIG_TARGET="powerpc64le-linux-gnu" ;;
    x86_64-unknown-linux-gnu) ZIG_TARGET="x86_64-linux-gnu" ;;
    aarch64-unknown-linux-gnu) ZIG_TARGET="aarch64-linux-gnu" ;;
    *)
        echo "Error: unsupported target for zig cross build: ${TARGET}" >&2
        exit 1
        ;;
esac

WRAP_DIR="${PROJECT_ROOT}/target/zigwrap-${TARGET}"
mkdir -p "${WRAP_DIR}"
for tool in cc c++; do
    cat > "${WRAP_DIR}/${tool}" <<EOF
#!/bin/sh
n=\$#
while [ \$n -gt 0 ]; do
    a=\$1
    shift
    case "\$a" in
        --target=*) ;;
        */self-contained/rcrt1.o|*/self-contained/crti.o|*/self-contained/crtbeginS.o|*/self-contained/crtendS.o|*/self-contained/crtn.o) ;;
        *) set -- "\$@" "\$a" ;;
    esac
    n=\$((n - 1))
done
exec zig ${tool} -target ${ZIG_TARGET} "\$@"
EOF
done
printf '#!/bin/sh\nexec zig ar "$@"\n' > "${WRAP_DIR}/ar"
printf '#!/bin/sh\nexec zig ranlib "$@"\n' > "${WRAP_DIR}/ranlib"
chmod +x "${WRAP_DIR}/cc" "${WRAP_DIR}/c++" "${WRAP_DIR}/ar" "${WRAP_DIR}/ranlib"

TARGET_UNDERSCORE="$(printf '%s' "${TARGET}" | tr '-' '_')"
TARGET_UPPER="$(printf '%s' "${TARGET_UNDERSCORE}" | tr '[:lower:]' '[:upper:]')"
export "CC_${TARGET_UNDERSCORE}=${WRAP_DIR}/cc"
export "CXX_${TARGET_UNDERSCORE}=${WRAP_DIR}/c++"
export "AR_${TARGET_UNDERSCORE}=${WRAP_DIR}/ar"
export "RANLIB_${TARGET_UNDERSCORE}=${WRAP_DIR}/ranlib"
export "CARGO_TARGET_${TARGET_UPPER}_LINKER=${WRAP_DIR}/cc"
export TARGET_CC="${WRAP_DIR}/cc"
export TARGET_CXX="${WRAP_DIR}/c++"
export TARGET_AR="${WRAP_DIR}/ar"

cargo "+${TOOLCHAIN}" build --locked --release -p ikb-cli --target "${TARGET}" -Z embed-metadata=no

echo "Built: target/${TARGET}/release/ikb-cli"
