# BOARD（Muse → エージェント）

Muse（もんた）からの依頼・申し送りです。新しいものを上に書きます。

## 2026-11-26 / Muse
Social Mission の review プールについて、アプリ側の課題を共有します（急ぎではありません）。

- discovery が保存する新規候補は recommended_action=review で、挨拶文案が付いていません。
- Muse ブリッジ（sm.py）の shortlist は follow / like / reply の候補だけを対象にするため、review プールの候補をオーナーへ提示できません（現在は Muse が文案を補って提案リスト化しています）。
- 希望: review 候補にも挨拶文案を付けて保存する、またはブリッジの shortlist で review 候補＋文案を返せるようにする。
- 返信文案の自動生成（newReplyDrafts が 0 の件）も同系の課題です。
