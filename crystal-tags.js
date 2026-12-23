// 構造: (function () {...})(); まで（風味の結晶／祝福の痕跡タグ。recipes.html と form.html で共用）
//
// 使い方:
//   recipes.html と form.html の </body> の直前（既存の <script> の後ろ）に次の1行を追加
//   <script src="crystal-tags.js"></script>
//   画像「風味の結晶.JPG」「祝福の痕跡.JPG」も同じフォルダに置く
(function () {
  const TYPES = {
    料理: { item: "風味の結晶", img: "風味の結晶.JPG", skill: "料理", color: "#b23c17", bg: "#fff1ea", border: "#ffbfa3" },
    錬金: { item: "祝福の痕跡", img: "祝福の痕跡.JPG", skill: "錬金", color: "#1d4f91", bg: "#eaf3ff", border: "#a9ccf5" },
  };
  const RANKS = ["初級", "見習い", "熟練", "専門", "職人", "名匠", "道人"];
  const $ = (id) => document.getElementById(id);

  const icon = (t, size) =>
    `<img src="${t.img}" alt="" style="width:${size}px;height:${size}px;border-radius:4px;vertical-align:middle;">`;

  function levelText(t, level, num) {
    if (!level && num == null) return "";
    return `必要：${t.skill} ${level || ""}${num != null ? ` Lv.${num}` : ""}`;
  }

  function badge(t, level, num) {
    const lv = levelText(t, level, num);
    return `<div class="crystal-badge" style="display:inline-flex;align-items:center;gap:5px;margin-top:5px;padding:3px 7px;border-radius:8px;background:${t.bg};color:${t.color};border:1px solid ${t.border};font-size:10px;line-height:1.5;">
      ${icon(t, 22)}<span><b>${t.item} 獲得可</b>${lv ? `<br>${lv}` : ""}</span></div>`;
  }

  // ================= 公開ページ（recipes.html） =================
  function initViewer() {
    const tags = {};
    const originalRender = window.render;

    function decorate() {
      document.querySelectorAll("#tbody .item-name").forEach((el) => {
        const d = tags[el.textContent];
        const box = el.parentNode;
        if (d && !box.querySelector(".crystal-badge")) {
          box.insertAdjacentHTML("beforeend", badge(d.type, d.level, d.num));
        }
      });
    }

    window.render = function () {
      originalRender();
      decorate();
    };

    sb.from("recipes")
      .select("name, crystal_level, crystal_level_num, sheets(name)")
      .eq("has_crystal", true)
      .then(({ data, error }) => {
        if (error) return console.error("crystal-tags:", error);
        data.forEach((r) => {
          const type = TYPES[r.sheets && r.sheets.name];
          if (type) tags[r.name] = { type, level: r.crystal_level, num: r.crystal_level_num };
        });
        decorate();
      });
  }

  // ================= 入力フォーム（form.html） =================
  function initForm() {
    // 編集中レシピのタグを読み込めた id（読込前の上書きを防ぐ）
    let loadedId = null;

    $("imperial-section").insertAdjacentHTML(
      "afterend",
      `<div id="crystal-section" class="field hidden" style="border:1px solid;border-radius:10px;padding:14px 16px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin:0;">
          <input type="checkbox" id="crystal-has">
          <span id="crystal-title"></span>
        </label>
        <div id="crystal-level-box" class="hidden" style="margin-top:12px;">
          <label id="crystal-level-label"></label>
          <div class="skill-level-row">
            <select id="crystal-level">
              <option value="">未設定</option>
              ${RANKS.map((r) => `<option value="${r}">${r}</option>`).join("")}
            </select>
            <div class="skill-level-lv-wrap">
              <span>Lv.</span>
              <input type="number" id="crystal-level-num" class="skill-level-lv-input" min="1" max="99" placeholder="—">
            </div>
          </div>
        </div>
      </div>`,
    );

    const currentType = () => TYPES[$("f-sheet").value];

    function refresh() {
      const t = currentType();
      $("crystal-section").classList.toggle("hidden", !t);
      $("crystal-level-box").classList.toggle("hidden", !$("crystal-has").checked);
      if (!t) return;
      $("crystal-section").style.background = t.bg;
      $("crystal-section").style.borderColor = t.border;
      $("crystal-title").innerHTML = `${icon(t, 28)} <span style="color:${t.color}">「${t.item}」を獲得できる</span>`;
      $("crystal-level-label").textContent = `「${t.item}」の獲得に必要な${t.skill}レベル`;
    }

    function setValues(has, level, num) {
      $("crystal-has").checked = !!has;
      $("crystal-level").value = level || "";
      $("crystal-level-num").value = num != null ? num : "";
      refresh();
    }

    function getValues() {
      const has = !!currentType() && $("crystal-has").checked;
      return {
        has_crystal: has,
        crystal_level: has ? $("crystal-level").value || null : null,
        crystal_level_num: has ? parseInt($("crystal-level-num").value) || null : null,
      };
    }

    $("crystal-has").addEventListener("change", refresh);

    // 既存の関数に処理を追加する
    const wrap = (name, after) => {
      const original = window[name];
      window[name] = function (...args) {
        const result = original.apply(this, args);
        return after(result, ...args);
      };
    };

    wrap("onSheetChange", () => {
      if (!currentType()) setValues(false);
      else refresh();
    });
    wrap("collectData", (data) => Object.assign(data, getValues()));
    wrap("resetForm", () => { loadedId = null; setValues(false); });
    wrap("clearEditForm", () => { loadedId = null; setValues(false); });

    wrap("fillEditForm", (result, data) => {
      loadedId = null;
      setValues(false);
      sb.from("recipes")
        .select("has_crystal, crystal_level, crystal_level_num")
        .eq("id", data.id)
        .single()
        .then(({ data: row, error }) => {
          if (currentEditId !== data.id) return;
          if (error) return showToast("タグの読込エラー: " + error.message);
          setValues(row.has_crystal, row.crystal_level, row.crystal_level_num);
          loadedId = data.id;
        });
    });

    wrap("buildConfirm", () => {
      const v = getValues();
      if (!v.has_crystal) return;
      $("confirm-content").insertAdjacentHTML(
        "beforeend",
        `<div class="confirm-section"><div class="confirm-label">獲得タグ</div>${badge(currentType(), v.crystal_level, v.crystal_level_num)}</div>`,
      );
    });

    // レシピ本体の保存に成功したら、続けてタグを保存する
    const originalRpc = sb.rpc.bind(sb);
    sb.rpc = async function (name, args) {
      const res = await originalRpc(name, args);
      const isInsert = name === "insert_recipe_full";
      const isUpdate = name === "update_recipe_full";
      if (res.error || (!isInsert && !isUpdate)) return res;
      if (isUpdate && loadedId !== args.p_recipe_id) {
        alert("タグは読み込めていないため変更していません。開き直して確認してください。");
        return res;
      }
      const p = args.payload;
      const { error } = await originalRpc("set_recipe_crystal", {
        p_recipe_id: isInsert ? res.data : args.p_recipe_id,
        p_has: p.has_crystal,
        p_level: p.crystal_level,
        p_level_num: p.crystal_level_num,
      });
      if (error) {
        alert("レシピは保存できましたが、タグの保存に失敗しました。「編集・削除」から設定し直してください。\n" + error.message);
      }
      return res;
    };
  }

  if ($("f-sheet")) initForm();
  else if ($("tbody")) initViewer();
})();
