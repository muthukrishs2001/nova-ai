## Project Architecture

<div class="mermaid">
flowchart TD
  subgraph group_web_application["Web application"]
    node_app_entry["App entry"]
    node_app_router["App router"]
    node_admin_panel["Admin panel"]
    node_guest_panel["Guest panel"]
    node_login_and_registration["Login and registration"]
    node_nova_hud["Nova HUD"]
    node_security_alarm["Security alarm"]
    node_command_encryption["Command encryption"]
    node_face_scanner["Face scanner"]
    node_service_worker["Service worker"]

    node_app_entry -->|main.jsx| node_app_router
    node_app_router -->|App.jsx| node_admin_panel
    node_app_router -->|App.jsx| node_guest_panel
    node_app_router -->|App.jsx| node_login_and_registration
    node_app_router -->|App.jsx| node_nova_hud
    node_nova_hud -->|NovaHud.jsx| node_security_alarm
    node_nova_hud -->|NovaHud.jsx| node_command_encryption
    node_nova_hud -->|NovaHud.jsx| node_face_scanner
    node_app_entry -->|sw.js| node_service_worker
  end

  subgraph group_backend_services["Backend services"]
    node_api_server["API server"]
    node_ai_routes["AI routes"]
    node_authentication_routes["Authentication routes"]
    node_control_routes["Control routes"]
    node_authentication_middleware["Authentication middleware"]
    node_security_logs["Security logs"]
    node_users["Users"]

    node_api_server -->|server.js| node_ai_routes
    node_api_server -->|server.js| node_authentication_routes
    node_api_server -->|server.js| node_control_routes
    node_ai_routes -->|aiRoutes.js| node_authentication_middleware
    node_control_routes -->|controlRoutes.js| node_authentication_middleware
    node_authentication_routes -->|authRoutes.js| node_users
    node_authentication_routes -->|authRoutes.js| node_security_logs
  end

  node_nova_hud -->|REST API / Socket| node_api_server
  node_login_and_registration -->|Auth API| node_authentication_routes
</div>

<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  mermaid.initialize({ startOnLoad: true, theme: 'default' });
</script>

