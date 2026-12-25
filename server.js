import { getOrCreatePlaceholder } from "./support/placeholder";
// import { simulateSlowFetch } from "./support/slowFetch";

const CACHE_DAY = 86400;
const CACHE_MON = CACHE_DAY * 30;

const headers = () => {
  return {
    
  }
};

function gzipResponse(data){
  const encoder = new TextEncoder();
  const bytes = encoder.encode(data);
  return Bun.gzipSync(bytes);
}

Bun.serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/") {
      let file = Bun.file("public/compressed/homepage.html");
      if ( !file ) file = Bun.file("public/homepage.html");
      return new Response(file, {
        headers: { 
          "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
          "Content-Type": "text/html",
          "Cache-Control": `public, max-age=${CACHE_DAY}`,
          "Content-Encoding": "gzip"
        }
      });
    }

    if (url.pathname === "/plp") {
      return new Response(Bun.file("public/plp.html"), {
        headers: { 
          "Content-Type": "text/html",
          "Cache-Control": `public, max-age=${CACHE_DAY}`
        }
      });
    }

    if (url.pathname.startsWith("/pdp")) {
      let productPage = url.pathname.replace('.html', '')
      let product = Bun.file(`public/${productPage}.html`);
      
      return new Response(product, {
        headers: { 
          "Content-Type": "text/html",
          "Cache-Control": `public, max-age=${CACHE_DAY}`
        }
      });
    }

    if (url.pathname === "/robots.txt") {
      return new Response(Bun.file("public/robots.txt"), {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": `public, max-age=${CACHE_DAY}`
        }
      });
    }

    if (url.pathname === "/sitemap.xml") {
      return new Response(Bun.file("public/sitemap.xml"), {
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": `public, max-age=${CACHE_DAY}`
        }
      });
    }

    if (url.pathname === "/partials/your-store-modal.html") {
      const delay = parseInt(url.searchParams.get('delay') || 0);
      await new Promise(resolve => setTimeout(resolve, delay));
      return new Response(Bun.file("partials/your-store-modal.html"), {
        headers: { 
          "Content-Type": "text/html",
          "Cache-Control": `public, max-age=${CACHE_MON}`
        }
      });
    }

    if (["/partials/zip-modal.html", "/partials/account-dropdown.html", "/partials/cart-dropdown.html"].includes(url.pathname)) {
      const delay = parseInt(url.searchParams.get('delay') || 0);
      await new Promise(resolve => setTimeout(resolve, delay));
      return new Response(Bun.file("." + url.pathname), {
        headers: { 
          "Content-Type": "text/html",
          "Cache-Control": `public, max-age=${CACHE_MON}`
        }
      });
    }

    if (url.pathname.startsWith("/navigation")) {
      const getCats = await import("./support/getCats.js");
      const pathParts = url.pathname.split("/");
      const device = url.searchParams.get('device') || null;
      const type = url.searchParams.get('type') || 'list';
      const category = pathParts[2] || 'root';
      const delay = parseInt(url.searchParams.get('delay') || 0);
      await new Promise(resolve => setTimeout(resolve, delay));
      if ( type === 'html' ) {
        if ( category === 'root' ) {
          const json = JSON.stringify(await getCats.html(category, device));
          return new Response(gzipResponse(json), {
            headers: { 
              "Cache-Control": `public, max-age=${CACHE_MON}`,
              "Content-Type": "application/json",
              "Content-Encoding": "gzip"
            },
          });
        } else {
          const html = await getCats.html(category, device);
          return new Response(html, {
            headers: { 
              "Cache-Control": `public, max-age=${CACHE_MON}`,
              "Content-Type": "text/html" 
            },
          });
        }
      } else {
        const json = JSON.stringify( await getCats[type === 'list' ? 'json' : 'map'](category, device) );
        return new Response(json, {
          headers: { 
            "Cache-Control": `public, max-age=${CACHE_MON}`,
            "Content-Type": "application/json" 
          },
        });
      }
    }

    if ( url.pathname.startsWith("/recommendations") ) {
      const recos = await import("./support/recommendations.js");
      const delay = parseInt(url.searchParams.get('delay') || 0);
      await new Promise(resolve => setTimeout(resolve, delay));
      const html = recos.getRecos();
      return new Response(html, {
        headers: { "Content-Type": "text/html" },
      });
    }

    if ( url.pathname.startsWith("/simulatedRecsEngine") ) {
      const engine = await import("./support/simulated-recs-engine.js");
      const delay = parseInt(url.searchParams.get('delay') || 0);
      const count = parseInt(url.searchParams.get('count') || 0);
      console.log("COUNT:", count)
      await new Promise(resolve => setTimeout(resolve, delay));
      const json = JSON.stringify( engine.getRecommendations(count) );
      return new Response(json, {
        headers: { "Content-Type": "application/json" },
      });
    }

    if ( url.pathname.startsWith("/multipleTiles") ) {
      const multiTiles = await import("./support/multipleTiles.js");
      const delay = parseInt(url.searchParams.get('delay') || 0);
      const ids = url.searchParams.get('ids') || '';
      const start = url.searchParams.get('start') || 0;
      const num = parseInt(url.searchParams.get('num') || 1);
      await new Promise(resolve => setTimeout(resolve, delay));
      const json = JSON.stringify( multiTiles.getTiles(num, start) );
      return new Response(json, {
        headers: { 
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${CACHE_MON}`
        }
      });
    }

    if ( url.pathname.startsWith("/addToWishlist") ) {
      const delay = 100;
      await new Promise(resolve => setTimeout(resolve, delay));

      return new Response({ added: true}, {
        headers: { 
          "Content-Type": "application/json"
        }
      });
    }

    if ( url.pathname.startsWith("/user") ) {
      const users = await import("./support/user.js");
      const delay = parseInt(url.searchParams.get('delay') || 0);
      const userId = url.searchParams.get('id') || '';
      await new Promise(resolve => setTimeout(resolve, delay));
      const json = JSON.stringify( users.getData(userId) );
      return new Response(json, {
        headers: { "Content-Type": "application/json" },
      });
    }

    if ( url.pathname.startsWith("/getSchema")){
      const schema = await import("./support/getSchema.js");
      const delay = parseInt(url.searchParams.get('delay') || 0);
      const page = url.searchParams.get('for') || '';
      const json = JSON.stringify(schema[page]);
      return new Response(gzipResponse(json), {
        headers: { 
          "Cache-Control": `public, max-age=${CACHE_MON}`,
          "Content-Type": "application/json",
          "Content-Encoding": "gzip"
        },
      });
    }

    if ( url.pathname.startsWith("/placeholder") ) {
      let file = await getOrCreatePlaceholder(url.pathname);
      return new Response(file, {
        headers: { "Cache-Control": `public, max-age=${CACHE_MON}` }
      });
    }

    const file = Bun.file(`./public${url.pathname}`);

    if (await file.exists()) {
      return new Response(file, { 
        headers: {
          "Cache-Control": `public, max-age=${CACHE_MON}`
        }
      });
    } else {
      console.log('not found', url.pathname);
    }

    // Fallback 404
    return new Response("Page Not Found", { status: 404 });
  }
});
