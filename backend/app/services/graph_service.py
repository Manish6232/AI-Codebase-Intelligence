import os
import networkx as nx
from typing import List, Dict, Any

class GraphService:
    @staticmethod
    def build_dependency_graph(files_data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Builds a code dependency graph from parsed files and their imports.
        Returns { nodes: [...], edges: [...], stats: {...} }
        """
        G = nx.DiGraph()
        file_paths = [f["path"] for f in files_data]
        file_map = {f["path"]: f for f in files_data}

        # Add all files as nodes
        for f in files_data:
            path = f["path"]
            content = f.get("content", "")
            lines = content.split("\n")
            from app.services.parser_service import ParserService
            lang = ParserService.detect_language(path)
            symbols = ParserService.extract_symbols(content, lang)
            
            G.add_node(
                path,
                label=os.path.basename(path),
                path=path,
                language=lang,
                lines=len(lines),
                symbols_count=len(symbols),
                group=path.split("/")[0] if "/" in path else "root"
            )

        # Detect imports and create edges
        for f in files_data:
            src_path = f["path"]
            content = f.get("content", "")
            from app.services.parser_service import ParserService
            lang = ParserService.detect_language(src_path)
            imports = ParserService.extract_imports(content, lang)

            for imp in imports:
                # Find matching target files
                for target_path in file_paths:
                    if target_path == src_path:
                        continue
                    
                    target_base = os.path.splitext(target_path)[0] # e.g. "src/auth/jwt"
                    target_module = target_base.replace("/", ".")   # e.g. "src.auth.jwt"
                    target_file = os.path.basename(target_base)      # e.g. "jwt"

                    # Python import matching
                    if target_module in imp or f"from {target_module}" in imp or f"import {target_file}" in imp:
                        G.add_edge(src_path, target_path, relation="imports")
                        break
                    
                    # JS/TS import matching e.g. "./AuthModal" or "@/components/AuthModal"
                    if f"/{target_file}" in imp or f"'{target_file}'" in imp or f'"{target_file}"' in imp:
                        G.add_edge(src_path, target_path, relation="imports")
                        break

        # Convert to serializable format
        nodes = []
        for node_id, attrs in G.nodes(data=True):
            in_deg = G.in_degree(node_id)
            out_deg = G.out_degree(node_id)
            nodes.append({
                "id": node_id,
                "label": attrs.get("label", node_id),
                "path": attrs.get("path", node_id),
                "language": attrs.get("language", "text"),
                "lines": attrs.get("lines", 0),
                "symbols_count": attrs.get("symbols_count", 0),
                "group": attrs.get("group", "root"),
                "inDegree": in_deg,
                "outDegree": out_deg,
                "importance": round(in_deg * 1.5 + out_deg * 0.5 + 1.0, 2)
            })

        edges = []
        for u, v, data in G.edges(data=True):
            edges.append({
                "source": u,
                "target": v,
                "relation": data.get("relation", "imports")
            })

        return {
            "nodes": nodes,
            "edges": edges,
            "stats": {
                "total_nodes": len(nodes),
                "total_edges": len(edges),
                "is_dag": nx.is_directed_acyclic_graph(G),
                "density": round(nx.density(G), 3) if len(nodes) > 1 else 0
            }
        }

graph_service = GraphService()

