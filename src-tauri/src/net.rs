use std::time::Duration;

use reqwest::{Client, Response};
use tauri::State;

use crate::{Res, store::Store, text};

const MAX_BODY: usize = 10 * 1024 * 1024;

/// Restrict the untrusted webview to these JSON endpoint prefixes.
const JSON_ENDPOINTS: &[&str] = &[
    "https://codeforces.com/api/",
    "https://cp-ally-ide.vercel.app/api/problem-sheets?",
    "https://api.github.com/repos/0xPolybit/pretest/releases/latest",
];

pub fn client() -> reqwest::Result<Client> {
    Client::builder()
        .user_agent(concat!("Pretest/", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(30))
        .build()
}

fn unreachable(e: reqwest::Error) -> String {
    log::warn!("request failed: {e:?}");
    let host = e.url().and_then(|u| u.host_str()).unwrap_or("the server").to_owned();
    if e.is_timeout() {
        format!("{host} took too long to answer. Try again in a moment.")
    } else {
        format!("Can’t reach {host}. Check your connection and try again.")
    }
}

async fn body(mut response: Response) -> Res<String> {
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(unreachable)? {
        bytes.extend_from_slice(&chunk);
        if bytes.len() > MAX_BODY {
            return Err("The response was too large.".into());
        }
    }
    String::from_utf8(bytes).map_err(text)
}

fn has_statement(html: &str) -> bool {
    html.contains("class=\"problem-statement\"")
}

fn is_browser_check(status: u16, html: &str) -> bool {
    matches!(status, 403 | 429 | 503) || html.contains("cf-chl") || html.contains("cf_chl_opt")
}

/// The full page of a problem, from the cache unless `refresh` is set.
#[tauri::command]
pub async fn fetch_problem(
    client: State<'_, Client>,
    store: State<'_, Store>,
    code: String,
    refresh: bool,
    contest_page: Option<bool>,
) -> Res<String> {
    if let Some(cached) = store.problem(&code)?
        && !refresh
    {
        return Ok(cached);
    }
    let (contest, index) = code.split_at(code.bytes().take_while(u8::is_ascii_digit).count());
    let mut error = String::new();
    let contest_url = format!("https://codeforces.com/contest/{contest}/problem/{index}");
    let urls = if contest_page.unwrap_or(false) {
        vec![contest_url]
    } else {
        vec![format!("https://codeforces.com/problemset/problem/{contest}/{index}"), contest_url]
    };
    for url in urls {
        let response = client.get(url).send().await.map_err(unreachable)?;
        let status = response.status().as_u16();
        let html = body(response).await?;
        if has_statement(&html) {
            store.save_problem(&code, &html)?;
            return Ok(html);
        }
        log::warn!("no statement for {code}: HTTP {status}, {} bytes", html.len());
        error = if is_browser_check(status, &html) {
            "Codeforces wants to check your browser first. Wait a minute, then try again.".into()
        } else {
            format!("Codeforces has no readable statement for {code}. Check the code, or open it in your browser.")
        };
    }
    Err(error)
}

#[tauri::command]
pub async fn fetch_contest(client: State<'_, Client>, contest: u32) -> Res<String> {
    let url = format!("https://codeforces.com/contest/{contest}");
    public_page(&client, url, "contest page").await
}

#[tauri::command]
pub async fn fetch_submission(client: State<'_, Client>, contest: u32, submission: u64) -> Res<String> {
    let url = format!("https://codeforces.com/contest/{contest}/submission/{submission}");
    public_page(&client, url, "submission").await
}

#[tauri::command]
pub async fn fetch_registrants(client: State<'_, Client>, contest: u32, page: u32) -> Res<String> {
    let mut url = format!("https://codeforces.com/contestRegistrants/{contest}");
    if page > 1 {
        url.push_str(&format!("/page/{page}"));
    }
    public_page(&client, url, "registration list").await
}

async fn public_page(client: &Client, url: String, resource: &str) -> Res<String> {
    let response = client.get(url).send().await.map_err(unreachable)?;
    let status = response.status().as_u16();
    let html = body(response).await?;
    if is_browser_check(status, &html) {
        return Err("Codeforces requires a browser check.".into());
    }
    if status != 200 {
        return Err(format!("Codeforces did not return the {resource}."));
    }
    Ok(html)
}

#[tauri::command]
pub async fn fetch_json(client: State<'_, Client>, url: String) -> Res<serde_json::Value> {
    if !JSON_ENDPOINTS.iter().any(|allowed| url.starts_with(allowed)) {
        return Err("That address is not allowed.".into());
    }
    // Codeforces reports API errors as JSON with a 400 status, so the body is parsed either way.
    let response = client.get(url).send().await.map_err(unreachable)?;
    serde_json::from_str(&body(response).await?).map_err(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tells_statements_and_browser_checks_apart() {
        // Real statements can mention "access denied"; only markup decides.
        assert!(has_statement("<div class=\"problem-statement\">print access denied</div>"));
        assert!(!has_statement("<title>Just a moment...</title>"));
        assert!(is_browser_check(403, ""));
        assert!(is_browser_check(200, "window._cf_chl_opt = {}"));
        assert!(!is_browser_check(200, "<title>Codeforces</title>"));
    }
}
