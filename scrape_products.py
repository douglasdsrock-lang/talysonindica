import urllib.request
import urllib.parse
import re
import json
import html
import sys

# Lista de links fornecidos pelo usuário
PRODUCT_LINKS = [
    "https://meli.la/1q2rhtP",
    "https://meli.la/1FqohgT",
    "https://meli.la/2AZ8exv",
    "https://meli.la/13gVpmj",
    "https://meli.la/1xPiTYy",
    "https://meli.la/2H1ZQvd",
    "https://meli.la/2yFPjin",
    "https://meli.la/2Jj9mGb",
    "https://meli.la/21j4e7y",
    "https://meli.la/29TXVUq",
    "https://meli.la/1YqmfGb",
    "https://meli.la/2fX8UpH",
    "https://meli.la/2aK827n",
    "https://meli.la/2FUC7Qq",
    "https://meli.la/1rDobsD",
    "https://meli.la/2A8P43U"
]

HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36',
    'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7'
}

def clean_title(title):
    # Decode html entities
    title = html.unescape(title)
    
    # Fix common encoding errors where ISO-8859-1 or Latin-1 characters get decoded wrongly
    try:
        # If it was decoded as Windows-1252/Latin-1 but was UTF-8 bytes
        title = title.encode('raw_unicode_escape').decode('utf-8')
    except (UnicodeEncodeError, UnicodeDecodeError):
        pass
    
    # Remove excess spaces
    title = re.sub(r'\s+', ' ', title).strip()
    return title

def scrape_link(url, index):
    print(f"[{index+1}/{len(PRODUCT_LINKS)}] Processando: {url}")
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=15) as response:
            final_url = response.geturl()
            
            # Read content and guess encoding
            raw_data = response.read()
            content_type = response.info().get('Content-Type', '')
            
            charset = 'utf-8'
            if 'charset=' in content_type:
                charset = content_type.split('charset=')[-1].strip()
            
            try:
                html_content = raw_data.decode(charset, errors='replace')
            except Exception:
                html_content = raw_data.decode('utf-8', errors='replace')
            
            # Extract og:image
            og_image = re.search(r'<meta[^>]*property=["\']og:image["\'][^>]*content=["\']([^"\']+)["\']', html_content)
            if not og_image:
                og_image = re.search(r'<meta[^>]*content=["\']([^"\']+)["\'][^>]*property=["\']og:image["\']', html_content)
                
            # Extract og:title
            og_title = re.search(r'<meta[^>]*property=["\']og:title["\'][^>]*content=["\']([^"\']+)["\']', html_content)
            if not og_title:
                og_title = re.search(r'<meta[^>]*content=["\']([^"\']+)["\'][^>]*property=["\']og:title["\']', html_content)

            # Get final values
            img_url = og_image.group(1) if og_image else ""
            title = og_title.group(1) if og_title else "Produto Sem Nome"
            
            # Clean title
            title = clean_title(title)
            
            # If title is generic or too long, we keep it but log it
            print(f"  -> Sucesso! Título: {title[:40]}...")
            
            return {
                "id": index + 1,
                "title": title,
                "image": img_url,
                "url": url,
                "final_url": final_url
            }
            
    except Exception as e:
        print(f"  -> Erro ao processar {url}: {e}", file=sys.stderr)
        return {
            "id": index + 1,
            "title": f"Produto Recomendado {index + 1}",
            "image": "",
            "url": url,
            "error": str(e)
        }

def main():
    # Carrega códigos existentes para preservar
    existing_codes = {}
    try:
        with open("products.json", "r", encoding="utf-8") as f:
            existing_data = json.load(f)
            for p in existing_data:
                if "url" in p and "code" in p:
                    existing_codes[p["url"]] = p["code"]
    except Exception as e:
        print(f"Aviso: Não foi possível carregar products.json para preservar códigos ({e}).")

    products = []
    for idx, url in enumerate(PRODUCT_LINKS):
        prod = scrape_link(url, idx)
        
        # Preserva o código existente se houver, ou cria um baseado no ID (ex: "01", "02")
        existing_code = existing_codes.get(url)
        if existing_code:
            prod["code"] = existing_code
        else:
            prod["code"] = f"{idx + 1:02d}"
            
        products.append(prod)
        
    # Salvar em products.json
    output_file = "products.json"
    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(products, f, ensure_ascii=False, indent=2)
        
    print(f"\nConcluído! {len(products)} produtos foram salvos em '{output_file}'.")

if __name__ == "__main__":
    main()
