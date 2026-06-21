#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Migra os dados publicados do `cotador-tabelas` (JSON em data/v1) para dentro
do banco SQLite do novo-sistema (Prisma).

Fonte:  ../../cotador-tabelas/data/v1/cidades/{cidade}/operadoras/*
Destino: ./prisma/dev.db  (tabelas: operadoras, planos, tabelas_preco, precos,
         faixas_etarias, hospitais, plano_hospitais, laboratorios)

Uso:  python migrate_cotador_data.py
"""
import os, json, sqlite3, shutil, re, sys
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DB   = os.path.join(HERE, "prisma", "dev.db")
DATA = os.path.abspath(os.path.join(HERE, "..", "..", "cotador-tabelas", "data", "v1"))

# Cidades a importar. Para incluir Campinas, acrescente "campinas-e-regiao".
# (Atenção: operadoras se repetem entre cidades — só faça isso se o cotador
#  passar a ter seletor de cidade, senão a mesma operadora aparece 2x.)
CIDADES = ["sao-paulo-grande-sp"]

NOW = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

def norm(s):
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())

def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)

def main():
    if not os.path.exists(DATA):
        sys.exit(f"ERRO: pasta de dados nao encontrada: {DATA}")
    if not os.path.exists(DB):
        sys.exit(f"ERRO: banco nao encontrado: {DB}")

    # Backup antes de mexer
    bak = DB + ".bak-" + datetime.now().strftime("%Y%m%d%H%M%S")
    shutil.copy2(DB, bak)
    print(f"Backup criado: {bak}")

    c = sqlite3.connect(DB)
    c.execute("PRAGMA foreign_keys = OFF")

    # 1) Limpa as tabelas de catálogo (na ordem das FKs)
    for t in ["precos", "plano_hospitais", "planos", "tabelas_preco",
              "hospitais", "laboratorios", "operadoras", "faixas_etarias"]:
        c.execute(f"DELETE FROM {t}")
    print("Tabelas de catalogo limpas.")

    # 2) Faixas etárias (master) -> ids 1..N na ordem do arquivo
    faixas = load(os.path.join(DATA, "master", "faixas-etarias.json"))["faixas"]
    faixa_id_por_codigo = {}
    for i, fx in enumerate(faixas, start=1):
        c.execute(
            "INSERT INTO faixas_etarias (id, codigo, descricao, idade_min, idade_max, ordem) "
            "VALUES (?,?,?,?,?,?)",
            (i, fx["faixa_codigo"], fx["descricao"], fx["idade_min"], fx["idade_max"], i),
        )
        faixa_id_por_codigo[fx["faixa_codigo"]] = i
    print(f"Faixas etarias: {len(faixas)}")

    tot = dict(operadoras=0, planos=0, tabelas=0, precos=0,
               hospitais=0, plano_hospitais=0, laboratorios=0)

    for cidade in CIDADES:
        base = os.path.join(DATA, "cidades", cidade, "operadoras")
        if not os.path.isdir(base):
            print(f"  (cidade sem operadoras: {cidade})")
            continue
        for op_slug in sorted(os.listdir(base)):
            op_dir = os.path.join(base, op_slug)
            planos_path = os.path.join(op_dir, "planos.json")
            if not os.path.isdir(op_dir) or not os.path.exists(planos_path):
                continue  # ignora pastas sem catálogo de planos

            meta = {}
            mp = os.path.join(op_dir, "meta.json")
            if os.path.exists(mp):
                meta = load(mp)

            # --- operadora ---
            cur = c.execute(
                "INSERT INTO operadoras (slug, nome, abrangencia, tipo_contratacao, "
                "modalidades, possui_pessoa_fisica, possui_empresarial, resumo, diferenciais, updated_at) "
                "VALUES (?,?,?,?,?,?,?,?,?,?)",
                (
                    op_slug,
                    meta.get("operadora_nome") or op_slug.title(),
                    meta.get("abrangencia"),
                    meta.get("tipo_contratacao"),
                    json.dumps(meta.get("modalidades")) if meta.get("modalidades") is not None else None,
                    1 if meta.get("possui_pessoa_fisica") else 0,
                    1 if meta.get("possui_empresarial") else 0,
                    meta.get("resumo"),
                    json.dumps(meta.get("diferenciais")) if meta.get("diferenciais") is not None else None,
                    NOW,
                ),
            )
            op_id = cur.lastrowid
            tot["operadoras"] += 1

            # --- planos ---  (map slug -> id; tb por slug normalizado p/ casar rede)
            plano_id_por_slug = {}
            for p in load(planos_path).get("planos", []):
                cur = c.execute(
                    "INSERT INTO planos (slug, nome, operadora_id, acomodacao, segmento, ativo, updated_at) "
                    "VALUES (?,?,?,?,?,1,?)",
                    (p["plano_slug"], p["nome"], op_id, p.get("acomodacao"), p.get("segmento"), NOW),
                )
                pid = cur.lastrowid
                plano_id_por_slug[p["plano_slug"]] = pid
                plano_id_por_slug[norm(p["plano_slug"])] = pid  # fallback normalizado
                tot["planos"] += 1

            def resolve_plano(slug):
                return plano_id_por_slug.get(slug) or plano_id_por_slug.get(norm(slug))

            # --- tabelas + precos ---
            tindex = os.path.join(op_dir, "tabelas", "index.json")
            if os.path.exists(tindex):
                for tb in load(tindex).get("tabelas", []):
                    cur = c.execute(
                        "INSERT INTO tabelas_preco (slug, nome, operadora_id, vidas_min, vidas_max, "
                        "coparticipacao, tipo_empresa, tipo_adesao, abrangencia) VALUES (?,?,?,?,?,?,?,?,?)",
                        (
                            tb["tabela_slug"], tb.get("tabela_nome") or tb["tabela_slug"], op_id,
                            tb.get("vidas_min"), tb.get("vidas_max"), tb.get("coparticipacao"),
                            tb.get("tipo_empresa"), tb.get("tipo_adesao"), tb.get("abrangencia"),
                        ),
                    )
                    tab_id = cur.lastrowid
                    tot["tabelas"] += 1

                    precos_path = os.path.join(op_dir, "tabelas", tb["tabela_slug"], "precos.json")
                    if not os.path.exists(precos_path):
                        continue
                    for pr in load(precos_path).get("precos", []):
                        pid = resolve_plano(pr["plano_slug"])
                        fid = faixa_id_por_codigo.get(pr["faixa_codigo"])
                        if pid is None or fid is None:
                            continue  # plano/faixa desconhecido -> ignora linha
                        c.execute(
                            "INSERT INTO precos (tabela_id, plano_id, faixa_id, preco) VALUES (?,?,?,?)",
                            (tab_id, pid, fid, float(pr["preco"])),
                        )
                        tot["precos"] += 1

            # --- rede credenciada (prefere rede.json: tem a matriz hospital x plano) ---
            rede_path = os.path.join(op_dir, "rede.json")
            if os.path.exists(rede_path):
                rede = load(rede_path)
                for h in rede.get("hospitais", []):
                    nome = h["nome"]
                    cur = c.execute(
                        "INSERT INTO hospitais (nome, nome_normalizado, cidade, bairro, regiao, operadora_id) "
                        "VALUES (?,?,?,?,?,?)",
                        (nome, h.get("nome_normalizado") or norm(nome), h.get("cidade"),
                         h.get("bairro"), h.get("regiao"), op_id),
                    )
                    hid = cur.lastrowid
                    tot["hospitais"] += 1
                    for cob in h.get("cobertura", []):
                        pid = resolve_plano(cob.get("plano_slug", ""))
                        if pid is None:
                            continue
                        c.execute(
                            "INSERT INTO plano_hospitais (plano_id, hospital_id, cobertura) VALUES (?,?,?)",
                            (pid, hid, cob.get("tipo_atendimento")),
                        )
                        tot["plano_hospitais"] += 1
                for lab in rede.get("laboratorios", []):
                    nome = lab["nome"]
                    c.execute(
                        "INSERT INTO laboratorios (nome, nome_normalizado, cidade, observacao, operadora_id) "
                        "VALUES (?,?,?,?,?)",
                        (nome, lab.get("nome_normalizado") or norm(nome),
                         lab.get("cidade"), lab.get("observacao"), op_id),
                    )
                    tot["laboratorios"] += 1

    c.commit()
    c.close()
    print("\n=== MIGRACAO CONCLUIDA ===")
    for k, v in tot.items():
        print(f"  {k:16} {v}")

if __name__ == "__main__":
    main()
