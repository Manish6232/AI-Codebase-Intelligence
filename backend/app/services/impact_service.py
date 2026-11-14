import networkx as nx
from typing import Dict, Any, List

class ImpactService:
    @staticmethod
    def analyze_change_impact(target_file: str, graph_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Determines the ripple effects / blast radius of modifying a given file.
        """
        G = nx.DiGraph()
        for node in graph_data.get("nodes", []):
            G.add_node(node["id"], **node)
        for edge in graph_data.get("edges", []):
            G.add_edge(edge["source"], edge["target"])

        if target_file not in G:
            return {
                "target": target_file,
                "found": False,
                "risk_level": "LOW",
                "direct_dependents": [],
                "transitive_dependents": [],
                "blast_radius_score": 0,
                "affected_endpoints": [],
                "recommended_tests": []
            }

        # In G, edge is source -> target (source imports target).
        # So dependents of target are predecessors in G!
        direct_dependents = list(G.predecessors(target_file))
        
        # Reverse graph to find all ancestors (transitive dependents)
        R = G.reverse()
        transitive_set = set(nx.descendants(R, target_file))
        transitive_dependents = [node for node in transitive_set if node not in direct_dependents]

        all_affected = [target_file] + direct_dependents + transitive_dependents
        affected_count = len(all_affected)

        # Classify risk
        if affected_count >= 5:
            risk = "CRITICAL"
        elif affected_count >= 3:
            risk = "HIGH"
        elif affected_count >= 2:
            risk = "MEDIUM"
        else:
            risk = "LOW"

        # Check for affected API routes or tests
        affected_endpoints = []
        recommended_tests = []
        for path in all_affected:
            if "route" in path.lower() or "api" in path.lower():
                affected_endpoints.append(path)
            if "test" in path.lower():
                recommended_tests.append(path)
            else:
                base = path.replace("src/", "tests/test_").replace(".py", ".py")
                recommended_tests.append(base)

        return {
            "target": target_file,
            "found": True,
            "risk_level": risk,
            "blast_radius_score": min(100, affected_count * 20),
            "total_impacted_files": affected_count,
            "direct_dependents": direct_dependents,
            "transitive_dependents": transitive_dependents,
            "affected_endpoints": list(set(affected_endpoints)),
            "recommended_tests": list(set(recommended_tests))[:5],
            "recommendation": f"Changes to {target_file} directly impact {len(direct_dependents)} file(s). Run targeted regression tests before merging."
        }

impact_service = ImpactService()

