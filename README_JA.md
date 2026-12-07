# Decky-Galgame-cuNNy
すべてのコンテンツは AI によって作成されました

[简体中文](README.md) | 日本語 | [English](README_EN.md)

Windows の Magpie に相当する超解像機能を SteamOS で実現し、Galgame（美少女ゲーム）でも手軽にニューラルネットワーク超解像を有効化できます

Decky Loader プラグインとカスタムビルドの gamescope を通じて CuNNy-4x16-NVL シェーダーを適用し、低解像度（720p / 1080p）の Galgame をリアルタイムで超解像して現在のディスプレイ解像度に合わせて自動出力します（4K / 2K / 1080p 外部モニターおよび Steam Deck に対応）

---

# 特徴

- SteamOS の読み取り専用システムを変更しない：すべての実行ファイルはユーザーディレクトリ（~/.local/bin）に配置されるため、読み取り専用パーティションの解除は不要で、SteamOS のシステムアップデート後も維持されます
- Gaming Mode と非 Steam ゲームに対応：起動スクリプトがネストされた gamescope の環境変数と xprop ウィンドウタグを自動処理し、非 Steam ゲームを Gaming Mode で起動した際の黒画面や無音の問題を解消します
- 出力解像度の自動適応：起動時にアクティブなディスプレイ解像度を自動認識（外部モニター優先、携帯モード時は 1280x800 に自動調整）するため、スクリプトの手動編集は不要です
- 40種類以上の Galgame エンジンとグラフィック API 検出を内蔵：ゲームフォルダを自動スキャンしてエンジンおよび DirectX バージョン（DDraw / D3D8 / D3D9 / D3D11 など）を判別し、PROTON_USE_WINED3D の有効化を推奨します
- プラグイン内でのワンタッチ導入・削除：コマンド入力不要で、Gaming Mode からランタイムの導入、圧縮ファイルの削除、導入済みファイルのアンインストールまで完結します
- 安全なバックアップと復元：元の起動オプションを自動バックアップし、いつでもワンクリックで復元可能；UI は简体中文 / 日本語 / English に対応しています

---

# インストール方法

事前に SteamOS へ Decky Loader をインストールしておいてください

1. 本リポジトリの [Releases](https://github.com/Azuuuma/Decky-Galgame-cuNNy/releases) ページから以下の 2 つのファイルをダウンロードします：
   - Decky-Galgame-cuNNy.zip（Decky プラグイン本体）
   - cuNNy-4x16-NVL.tar.gz（超解像ランタイム、約 2MB）
2. cuNNy-4x16-NVL.tar.gz は解凍せず、そのままダウンロードフォルダ ~/Downloads/ に保存します
3. SteamOS Gaming Mode に切り替えます：
   - Decky 設定を開き、開発者モード（Developer Mode）を有効にします
   - ZIP ファイルからプラグインをインストール（Install Plugin from ZIP）を選択し、Decky-Galgame-cuNNy.zip を選んでインストールを完了します
4. Decky サイドバーから CuNNy-4x16-NVL プラグインを開き、上部の「cuNNyを導入」ボタンを押します
5. 導入完了後、画面の案内に従って「圧縮ファイルを削除」を押すとダウンロードフォルダの空き容量を確保できます

---

# 使い方

1. プラグイン内で設定したい Steam ゲームまたは非 Steam ゲームを選択します
2. ゲームのネイティブ解像度を選択します（多くの Galgame は 1280x720 または 1920x1080 を使用しています）
3. 必要に応じてロケール、MangoHud（フレームレートや消費電力の情報を見たい場合のみ有効化してください。超解像コマンド使用時は標準のパフォーマンスモニターのフレームレート表示が不正確になります）を選択し、自動検出の結果を参考に PROTON_USE_WINED3D=1 を有効にするか決めます
4. 「適用」を押して起動オプションを書き込み、そのままゲームを起動すると有効になります；元に戻したい場合は「元に戻す」を押してください

---

# アンインストール

- 超解像実行ファイルの削除：プラグイン最下部の「CuNNyを削除」（2 回押しで確認）をクリックすると、~/.local/bin/ に導入された実行ファイルを完全に削除できます
- プラグイン本体の削除：Decky Loader のプラグイン管理一覧から Decky-Galgame-cuNNy をアンインストールしてください

---

# 互換性について

- ビルド済みの cuNNy-4x16-NVL.tar.gz は比較的新しいバージョンの SteamOS 向けに構築されており、同バージョンまたは近いバージョンの SteamOS であればローカルビルド不要でそのまま動作します
- 将来的な SteamOS の大型アップデートによりシステム共有ライブラリの互換性が失われた場合は、アップストリームのソースコードを参考に再ビルドし、~/.local/bin/gamescope-cunny を差し替えてください

---

# ライセンスと謝辞

本リポジトリは GPL-3.0 ライセンスおよびアップストリームプロジェクトのオープンソースライセンスに準拠しており、ビルド済みランタイムと関連ドキュメントを提供しています

以下のオープンソースプロジェクトに感謝いたします：
- [Gamescope](https://github.com/ValveSoftware/gamescope)
- [Gamescope PR #2072](https://github.com/ValveSoftware/gamescope/pull/2072)
- [CuNNy](https://github.com/funnyplanter/CuNNy)
- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader)
