{ nixpkgs }:
let
  readme = ''
    # flake_pkgs_let.nix —— 统一开发环境配置全集

    ## 作用
    - 所有项目共享的开发环境包配置全集，项目 flake.nix 按需引入其中的组。
    - 本文件所有副本必须保持完全一致；修改后需同步到：
      - os-config/dev-env/flake_pkgs_let.nix（模板与系统模块的数据源）
      - 各项目根目录的 flake_pkgs_let.nix

    ## 使用方式（项目 flake.nix）
    - import ./flake_pkgs_let.nix 取得 env，按需 inherit 需要的组：
        env = import ./flake_pkgs_let.nix { inherit nixpkgs; };
        inherit (env) system pkgs rustPackages desktopPackages android;
    - devShell 中 packages 组合各组的 .packages，env 组合各组的 .env。

    ## 配置组说明
    - basePackages：基础工具全集 all = utils + net + archive + dev + build + libs
      - utils 通用命令 / net 网络下载 / archive 压缩打包 / dev 开发辅助 / build 编译工具链 / libs 编译链接库
    - jsPackages：nodejs + bun + typescript + tsserver + prettierd（前端）
    - languagePackages：系统级语言运行时、LSP、格式化器与常用开发工具
    - cloudflarePackages：wrangler（Cloudflare Workers）
    - playwrightPackages / playwrightLibPath：chromium 及运行库路径
    - rustPackages：rustup + LLVM + 编译链接工具；env 含 RUSTFLAGS / sccache 等
      - cargo 子命令不在此处引入，统一由 rustup 管理，首次使用执行：
          rustup default nightly-2027-01-01
          cargo install cargo-release cargo-nextest cargo-binstall cargo-edit
          cargo install cargo-tauri（按需）
      - Rust 一律用日更版，锁定 nightly-2027-01-01，不用稳定版；交叉编译用 zig
      - 全局 PATH 已包含 ~/.cargo/bin，cargo install 后立即可用
    - desktopPackages：Linux 桌面 GUI 依赖（GTK / WebKitGTK / 图形栈），Tauri / Flutter / Electron 通用
    - espPackages：ESP32 工具（espflash / esptool / espup / ldproxy 等）+ esp-idf 动态库与 python 依赖 + pip 国内镜像
    - docsPackages：文档工具 all = hugo + jekyll + mdbook
    - golangPackages：go + gopls + delve；env 含 GOPROXY 国内镜像
    - zigPackages：zig + zls + zigdoc
    - nimPackages：nim + nimble + nimlangserver + nph
    - odinPackages：odin + ols（含 odinfmt）
    - wchPackages：WCH 工具（wlink、wchisp、rvprog、minichlink、wch-openocd）
    - ch32Packages：wchPackages + CH32 专用 gdb-svd、LLVM、GDB 与串口；Zig 由 zigPackages 提供
    - pythonPackages：python314 + uv / ruff / pyright 等
    - flutterPackages：flutter（Android 构建依赖 android 组）
    - android：Android SDK / NDK + jdk17；env 含 ANDROID_HOME / JAVA_HOME 等

    ## 快速上手
    - 复制 os-config/dev-env/flake_tpl_*.nix（按语言组合命名）到项目改名 flake.nix 即可使用。
    - 组合模板：flake_tpl_rust_tauri（Rust + Tauri + Android + Bun）、flake_tpl_all（全量）。

    ## 系统级引入（可选）
    - os-config modules/dev/dev_base_and_import_all.nix 将全部包挂入系统 systemPackages：
      - 防止 nix-collect-garbage 清理开发环境包（devShell 包不在系统闭包内）
      - 仅引入 packages，不注入 env，避免污染日用环境
  '';
  system = "x86_64-linux";
  pkgs = import nixpkgs {
    inherit system;
    config = {
      allowUnfree = true;
      android_sdk.accept_license = true;
    };
  };

  pick =
    set: names:
    map (n: pkgs.lib.getAttrFromPath (pkgs.lib.splitString "." n) set) (pkgs.lib.splitString "|" names);
  pkgList = pick pkgs;

  basePackages = rec {
    utils = pkgList "git|hivemind|tree|ripgrep|jq|file|bc|lsof|dconf|coreutils-full";
    net = pkgList "curl|wget|buf";
    archive = pkgList "unzip|zip|xz|zstd|p7zip|upx";
    dev = pkgList "shellcheck|shfmt|taplo|pkg-config|perl|dpkg|protobuf|bash-language-server|marksman|lua|luarocks";
    build = pkgList "gcc|gnumake|cmake|ninja|binutils|patchelf";
    libs = pkgList "openssl|openssl.dev|sqlite|zlib|zlib.dev";
    all = utils ++ net ++ archive ++ dev ++ build ++ libs;
  };

  jsPackages = pkgList "nodejs|pnpm|bun|typescript|typescript-language-server|prettierd";

  nodejs = {
    env = {
      NPM_CONFIG_PREFIX = "/home/nixos/.npm-global";
    };
  };

  languagePackages = rec {
    python = pkgs.python314.withPackages (
      ps: with ps; [
        pip
        requests
        pyyaml
        toml
        tkinter
        numpy
        pandas
        scipy
        scikit-learn
        matplotlib
        pillow
        beautifulsoup4
        lxml
        httpx
        aiohttp
        flask
        fastapi
        uvicorn
        django
        pytest
        openpyxl
        python-dotenv
        click
        tqdm
        rich
      ]
    );
    packages =
      with pkgs;
      [
        mise
        python
        uv
        ruff
        python314Packages.debugpy
        pyright
        go
        gopls
        golangci-lint
        gofumpt
        delve
        lua-language-server
        stylua
        vscode-langservers-extracted
        vscode-js-debug
        taplo
        yaml-language-server
        kdlfmt
        nixfmt
        nixd
        nil
        nixpkgs-fmt
        shfmt
        # bruno
        yaak
        jq
        ripgrep
        tokei
        lsof
        file
        tree
        perl
        bc
        xdg-utils
        sshpass
        xdotool
        pciutils
        usbutils
        vips
        imagemagick
        ffmpeg-full
        hugo
      ]
      ++ jsPackages;
  };

  cloudflarePackages = [ ];

  playwrightLibPath = pkgs.lib.makeLibraryPath (
    pick pkgs "nspr|nss|cups|expat|libxcb|libXcomposite|libXdamage|libgbm|systemd|alsa-lib"
  );
  playwrightPackages = pkgList "chromium";
  rustPackages = rec {
    libPath = pkgs.lib.makeLibraryPath (pkgList "openssl|curl|zlib|stdenv.cc.cc.lib");
    serverLibPath = pkgs.lib.makeLibraryPath (pkgList "openssl|sqlite|zlib|libffi");
    rustFlags = "-Cdebuginfo=1 -Ccodegen-units=1 -Clink-arg=-fuse-ld=lld -Csplit-debuginfo=packed -Clink-arg=-Wl,-rpath,${serverLibPath} -Clink-arg=-Wl,-rpath,${desktopPackages.libPath}";
    # rustup default nightly-2027-01-01
    # Rust 一律用日更版，锁定 nightly-2027-01-01，不用稳定版；交叉编译用 zig
    # cargo install cargo-release cargo-nextest cargo-binstall cargo-edit
    # cargo install cargo-tauri
    packages = pkgList "rustup|zig_0_17|sccache|mold|lldb|llvmPackages_21.clang|llvmPackages_21.libclang|llvmPackages_21.libllvm|llvmPackages_21.lld|gcc|gnumake|cmake|ninja|binutils|patchelf";
    env = {
      RUSTFLAGS = rustFlags;
      RUSTC_WRAPPER = "sccache";
      SCCACHE_CACHE_SIZE = "30G";
      CARGO_BUILD_JOBS = "12";
      CARGO_INCREMENTAL = "0";
      CARGO_PROFILE_DEV_INCREMENTAL = "false";
      CARGO_PROFILE_DEV_DEBUG = "0";
      CARGO_CACHE_RUSTC_INFO = "0";
      RUSTC_CODEGEN_UNITS = "1";
      LIBCLANG_PATH = "${pkgs.llvmPackages_19.libclang.lib}/lib";
      LIBRARY_PATH = "${serverLibPath}:${desktopPackages.libPath}";
      LD_LIBRARY_PATH = libPath;
    };
  };
  desktopPackages = {
    libPath = pkgs.lib.makeLibraryPath (
      pkgList "libglvnd|mesa|libgbm|wayland|libx11|libxrandr|libxrender|libxcursor|libxinerama|libxi|libxext|libxfixes|libxcb|libXcomposite|libXdamage|glib|gtk3|cairo|pango|gdk-pixbuf|atk|harfbuzz|pcre2|gst_all_1.gstreamer|gst_all_1.gst-plugins-base|gst_all_1.gst-plugins-good|gst_all_1.gst-plugins-bad|gst_all_1.gst-plugins-ugly|gst_all_1.gst-libav|libsoup_3|webkitgtk_4_1|dbus|at-spi2-core|libxkbcommon|libayatana-appindicator|librsvg|nss|nspr|cups|expat|systemd|udev|alsa-lib"
    );
    packages = pkgList "webkitgtk_4_1|webkitgtk_4_1.dev|libsoup_3|libsoup_3.dev|gtk3|gtk3.dev|glib|glib.dev|cairo.dev|pango.dev|gdk-pixbuf.dev|atk.dev|harfbuzz.dev|libepoxy.dev|librsvg|librsvg.dev|at-spi2-core.dev|dbus.dev|libayatana-appindicator|glib-networking|gsettings-desktop-schemas|libglvnd|libglvnd.dev|mesa|libxkbcommon.dev|wayland.dev|libx11.dev|libxext.dev|libxi.dev|libxrandr.dev|libxrender.dev|libxcursor.dev|libxinerama.dev|libxfixes.dev|libxcb|libXcomposite|libXdamage|libxtst|libxxf86vm|libdrm|libffi.dev|pcre2.dev|openssl|openssl.dev|sqlite.dev|zlib.dev|expat|nss|nspr|cups|udev|alsa-lib|gst_all_1.gstreamer|gst_all_1.gst-plugins-base|gst_all_1.gst-plugins-good|gst_all_1.gst-plugins-bad|gst_all_1.gst-plugins-ugly|gst_all_1.gst-libav|dconf";
    env = {
      GIO_EXTRA_MODULES = "${pkgs.glib-networking}/lib/gio/modules:${pkgs.dconf.lib}/lib/gio/modules";
      GST_PLUGIN_SYSTEM_PATH_1_0 = (
        pkgs.lib.concatStringsSep ":" (
          map (pkg: "${pkgs.lib.getOutput "out" pkg}/lib/gstreamer-1.0") (
            pick pkgs.gst_all_1 "gstreamer|gst-plugins-base|gst-plugins-good|gst-plugins-bad|gst-plugins-ugly|gst-libav"
          )
        )
      );
      GST_PLUGIN_SCANNER_1_0 = "${pkgs.lib.getOutput "out" pkgs.gst_all_1.gstreamer}/libexec/gstreamer-1.0/gst-plugin-scanner";
      WEBKIT_DISABLE_COMPOSITING_MODE = "1";
    };
  };
  espPackages = rec {
    libPath = pkgs.lib.makeLibraryPath (pkgList "libxml2|xz|zlib|libffi");
    tools = pkgList "espflash|esptool|espup|ldproxy|mpremote|minicom|picocom|libxml2|xz|cmake|ninja|python314";
    pythonDeps =
      ps: with ps; [
        pyserial
        pyparsing
        click
        packaging
        pyyaml
        setuptools
        pyelftools
        construct
        cryptography
        pygdbmi
        requests
      ];
    env = {
      LD_LIBRARY_PATH = libPath;
      PIP_INDEX_URL = "https://mirrors.aliyun.com/pypi/simple/";
      PIP_EXTRA_INDEX_URL = "https://dl.espressif.com/pypi";
      PIP_TRUSTED_HOST = "mirrors.aliyun.com dl.espressif.com";
    };
  };

  docsPackages = rec {
    hugo = pkgList "hugo|go";
    jekyll = [ (pkgs.ruby.withPackages (_: [ pkgs.bundler ])) ];
    mdbook = pkgList "mdbook";
    all = hugo ++ jekyll ++ mdbook;
  };

  golangPackages = {
    packages = pkgList "go|gopls|delve";
    env = {
      GOPROXY = "https://goproxy.cn,direct";
      GOSUMDB = "sum.golang.org";
    };
  };

  zigPackages = pkgList "zig_0_17|zls|zigdoc";
  nimPackages = pkgList "nim|nimble|nimlangserver|nph";
  odinPackages = pkgList "odin|ols";
  wchOpenocd = pkgs.stdenv.mkDerivation {
    pname = "wch-openocd";
    version = "0.11.0-unstable-2024-11-26";
    src = pkgs.fetchurl {
      url = "https://codeload.github.com/cjacker/wch-openocd/tar.gz/2b6802dde74a9560bdfb6eeecb6aff8a13cf8139";
      name = "wch-openocd-2b6802d.tar.gz";
      hash = "sha256-+u1bKDSA8uKsGqaBlLVHp8KbLncPTT5u7M2pnPlTYPA=";
    };
    jimtcl = pkgs.fetchurl {
      url = "https://codeload.github.com/msteveb/jimtcl/tar.gz/refs/tags/0.82";
      name = "jimtcl-0.82.tar.gz";
      hash = "sha256-6K+Sm4FeTTDlT/EWsrkz5WwAoCuREFKdGlhmCyRprqc=";
    };
    nativeBuildInputs = pkgList "autoconf|automake|libtool|pkg-config|tcl|texinfo";
    buildInputs = pkgList "libusb1";
    postPatch = ''
      rm -rf jimtcl
      mkdir jimtcl
      tar -xzf "$jimtcl" --strip-components=1 -C jimtcl
      substituteInPlace configure.ac \
        --replace-fail jimtcl/configure.ac jimtcl/configure \
        --replace-fail --disable-install-jim "--disable-install-jim --disable-ssl"
      mkdir -p build-aux
      cp jimtcl/autosetup/autosetup-config.guess build-aux/config.guess
      cp jimtcl/autosetup/autosetup-config.sub build-aux/config.sub
      patchShebangs jimtcl
    '';
    preConfigure = ''
      autoreconf --force --install --no-recursive
      patchShebangs build-aux jimtcl
    '';
    configureFlags = [
      "--program-prefix=wch-"
      "--enable-wlinke"
      "--disable-ch347"
      "--disable-ftdi"
      "--disable-ft232r"
      "--disable-linuxgpiod"
      "--disable-jlink"
      "--disable-internal-libjaylink"
      "--disable-werror"
      "--without-capstone"
    ];
    env.NIX_CFLAGS_COMPILE = "-std=gnu17";
    strictDeps = true;
    enableParallelBuilding = true;
    doInstallCheck = true;
    installCheckPhase = ''
      "$out/bin/wch-openocd" --version
      "$out/bin/wch-openocd" -f target/wch-riscv.cfg -c shutdown
    '';
    meta = {
      description = "WCH OpenOCD with WCH-Link and QingKe RISC-V support";
      homepage = "https://github.com/cjacker/wch-openocd";
      license = pkgs.lib.licenses.gpl2Plus;
      mainProgram = "wch-openocd";
      platforms = pkgs.lib.platforms.linux;
    };
  };

  ch32GdbSvd =
    let
      plugin = pkgs.fetchzip {
        url = "https://codeload.github.com/Flameeyes/PyCortexMDebug/tar.gz/a13a11fbba6de5e75ef86b276d520aba40197dda";
        extension = "tar.gz";
        hash = "sha256-CvilX9+DXBbxJi4brXMvtKNYw0M7gxULXwvDd8opbwQ=";
      };
      svd = pkgs.fetchurl {
        url = "https://raw.githubusercontent.com/ch32-rs/ch32-rs/110527ef5fcfaea7bfee1014d58b5c7d9a4cef75/svd/vendor/CH32V203xx.svd";
        hash = "sha256-qhh0RPkk8o1Z6JhWP/vW52tsO/0tNt2db+T6w4EkXno=";
      };
    in
    pkgs.writeShellScriptBin "gdb-svd" ''
      exec ${pkgs.lib.getExe pkgs.gdb} \
        -iex "python import sys; sys.path.insert(0, '${plugin}'); from cmdebug.svd_gdb import LoadSVD; LoadSVD()" \
        -iex "svd_load ${svd}" "$@"
    '';

  rvprog = pkgs.python314Packages.buildPythonApplication {
    pname = "rvprog";
    version = "1.13.0";
    pyproject = true;
    src = pkgs.fetchurl {
      url = "https://files.pythonhosted.org/packages/7f/02/b145f10e7df734a0960e8251e0ca4196453405411287494bf18b3b3aadf2/rvprog-1.13.0.tar.gz";
      hash = "sha256-3BS+1HT15aNUqnTSd+9hVD7+wIf4HfZEGRWyuJDmysU=";
    };
    build-system = [ pkgs.python314Packages.setuptools ];
    dependencies = [ pkgs.python314Packages.pyusb ];
    pythonImportsCheck = [ "rvprog" ];
    meta = {
      description = "Programming tool for WCH RISC-V microcontrollers using WCH-Link";
      homepage = "https://github.com/wagiminator/MCU-Flash-Tools";
      license = pkgs.lib.licenses.mit;
      mainProgram = "rvprog";
      platforms = pkgs.lib.platforms.linux;
    };
  };

  minichlink = pkgs.stdenv.mkDerivation {
    pname = "minichlink";
    version = "0-unstable-2026-12-25";
    src = pkgs.fetchurl {
      url = "https://codeload.github.com/cnlohr/ch32fun/tar.gz/b199fa5163743c5fdc7105207fcb2e3ec694a434";
      name = "ch32fun-b199fa5.tar.gz";
      hash = "sha256-Pk6mnwiooIrhSRoZuHmBdkOd7QdFlw7KC+FKFU5E+dU=";
    };
    postUnpack = ''
      export sourceRoot="$sourceRoot/minichlink"
    '';
    buildInputs = pkgList "udev|libusb1";
    installPhase = ''
      runHook preInstall
      mkdir -p $out/bin $out/lib $out/lib/udev/rules.d
      cp minichlink $out/bin/
      cp minichlink.so $out/lib/
      cp 99-minichlink.rules $out/lib/udev/rules.d/
      runHook postInstall
    '';
    meta = {
      description = "Programmer and debugger for WCH-LinkE and WCH RISC-V microcontrollers";
      homepage = "https://github.com/cnlohr/ch32fun";
      license = pkgs.lib.licenses.mit;
      mainProgram = "minichlink";
      platforms = pkgs.lib.platforms.linux;
    };
  };

  wchPackages =
    pkgList "wlink|wchisp"
    ++ [
      wchOpenocd
      rvprog
      minichlink
    ];

  ch32Packages =
    wchPackages
    ++ pkgList "gdb|tio"
    ++ [
      (pkgs.lib.getBin pkgs.llvmPackages.llvm)
      ch32GdbSvd
    ];

  pythonPackages = {
    packages = [
      (pkgs.python314.withPackages (
        ps: (espPackages.pythonDeps ps) ++ (pick ps "pip|tkinter|json5|protobuf|click|pyyaml")
      ))
    ]
    ++ pkgList "uv|ruff|python314Packages.debugpy|pyright";
  };
  flutterPackages = pkgList "flutter";

  android = rec {
    sdk =
      (pkgs.androidenv.composeAndroidPackages {
        cmdLineToolsVersion = "latest";
        platformToolsVersion = "latest";
        buildToolsVersions = pkgs.lib.splitString "|" "35.0.0|36.1.0";
        platformVersions = pkgs.lib.splitString "|" "34|35|36";
        includeNDK = true;
        ndkVersion = "28.2.13676358";
        includeCmake = true;
        includeEmulator = false;
        includeSources = false;
      }).androidsdk;
    home = "${sdk}/libexec/android-sdk";
    ndk = "${home}/ndk/28.2.13676358";
    packages = [ sdk ] ++ pkgList "jdk17|cargo-ndk|usbutils|scrcpy";
    env = {
      ANDROID_HOME = home;
      ANDROID_SDK_ROOT = home;
      ANDROID_NDK = ndk;
      ANDROID_NDK_HOME = ndk;
      JAVA_HOME = "${pkgs.jdk17}";
      GRADLE_OPTS = "-Dorg.gradle.project.android.aapt2FromMavenOverride=${home}/build-tools/35.0.0/aapt2";
    };
  };
in
{
  inherit
    readme
    system
    pkgs
    basePackages
    jsPackages
    nodejs
    languagePackages
    cloudflarePackages
    playwrightLibPath
    playwrightPackages
    rustPackages
    desktopPackages
    espPackages
    docsPackages
    golangPackages
    zigPackages
    nimPackages
    odinPackages
    wchPackages
    ch32Packages
    pythonPackages
    flutterPackages
    android
    ;
}
