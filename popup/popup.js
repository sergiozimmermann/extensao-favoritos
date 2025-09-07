document.addEventListener("DOMContentLoaded", () => {
  async function getCurrentTabUrl() {
    let queryOptions = { active: true, currentWindow: true };
    let [tab] = await chrome.tabs.query(queryOptions);
    return tab.url; // Returns the URL of the active tab
  }

  async function getCurrentTabTitle() {
    let queryOptions = { active: true, currentWindow: true };
    let [tab] = await chrome.tabs.query(queryOptions);
    return tab.title; // Returns the Title of the active tab
  }

  const tituloFavoritoElement = document.querySelector("#titulo-favorito");

  function focusOnTitulo() {
    tituloFavoritoElement.focus();
  }

  focusOnTitulo();

  const urlFavoritoElement = document.querySelector("#url-favorito");
  getCurrentTabUrl().then((url) => {
    urlFavoritoElement.value = url;
  });

  function handleCriarFavorito() {
    const tituloFavorito = document.querySelector("#titulo-favorito").value;
    const urlFavorito = document.querySelector("#url-favorito").value;
    criarFavorito(tituloFavorito, urlFavorito);
  }

  const criarFavoritoButton = document.querySelector("#criar-favorito");
  criarFavoritoButton.addEventListener("click", handleCriarFavorito);

  tituloFavoritoElement.addEventListener("keyup", function (e) {
    if (e.key === "Enter" || e.keyCode === 13) {
      handleCriarFavorito();
    }
  });

  urlFavoritoElement.addEventListener("keyup", function (e) {
    if (e.key === "Enter" || e.keyCode === 13) {
      handleCriarFavorito();
    }
  });

  const listaFavoritosElement = document.querySelector("ul.lista-favoritos");

  atribuiFuncaoBotoes();

  function atribuiFuncaoBotoes() {
    document.querySelectorAll(".sync-favorito").forEach((button) => {
      button.removeEventListener("click", handleSyncFavorito);
      button.addEventListener("click", handleSyncFavorito);
    });
    document.querySelectorAll(".remover-favorito").forEach((button) => {
      button.removeEventListener("click", handleRemoverFavorito);
      button.addEventListener("click", handleRemoverFavorito);
    });
    document.querySelectorAll(".clear-time").forEach((span) => {
      span.removeEventListener("click", handleClearTime);
      span.addEventListener("click", handleClearTime);
    })
  }

  function handleSyncFavorito() {
    const idFavorito = this.getAttribute("id-favorito");
    const timeFavorito = document.querySelector(`#card-favorito-${idFavorito} input#tempo`)?.value;    
    syncFavorito(idFavorito, timeFavorito);
  }

  function handleRemoverFavorito() {
    const idFavorito = this.getAttribute("id-favorito");
    removerFavorito(idFavorito); // chama a função passando o id
  }

  function handleClearTime() {
    const idFavorito = this.getAttribute("id-favorito");
    document.querySelector(`#card-favorito-${idFavorito} input#tempo`).value = '00:00:00';
  }

  async function getFavoritos() {
    const result = await chrome.storage.local.get(["extensao-favoritos"]);
    const extensaoFavoritos = result["extensao-favoritos"];
    // return JSON.parse(extensaoFavoritos);
    return extensaoFavoritos;
  }

  function htmlFavorito(idFavorito, tituloFavorito, urlFavorito, timeFavorito) {
    const html = `<li id="card-favorito-${idFavorito}" class="card-favorito">
                <h4 class="titulo-favorito">${tituloFavorito}</h4>
                <div class="inputs-favorito">
                  <input type="time" id="tempo" name="tempo" step="1" value="${timeFavorito ?? '00:00:00'}">
                  <span class="clear-time" id-favorito="${idFavorito}">X</span>
                </div>
                <div class="botoes-favorito">
                    <a href="${urlFavorito}" target="_blank" class="link-ver-favorito"><button class="ver-favorito btn btn-secondary"><i class="fa fa-external-link"></i></button></a>
                    <button class="sync-favorito btn btn-primary" id-favorito="${idFavorito}">Sync</button>
                    <button class="remover-favorito btn btn-danger" id-favorito="${idFavorito}"><i class="fa fa-trash"></i></button>
                </div>
                <div class="message-favorito-wrapper"><span class="message-favorito"></span></div>
            </li>`;

    return html;
  }

  function limparHtmlListaFavoritos() {
    document.querySelector("ul.lista-favoritos").innerHTML = "";
  }

  function montaListaFavoritos() {
    limparHtmlListaFavoritos();
    getFavoritos().then((extensaoFavoritos) => {
      const extensaoFavoritosHtml = extensaoFavoritos.map((fav) =>
        htmlFavorito(fav.id, fav.titulo, fav.url, fav.time)
      );
      const extensaoFavoritosHtmlJoined = extensaoFavoritosHtml.join(" ");
      listaFavoritosElement.innerHTML = extensaoFavoritosHtmlJoined;

      atribuiFuncaoBotoes();
    });
  }

  montaListaFavoritos();

  function criarFavorito(tituloFavorito, urlFavorito) {
    searchBookmarkByUrl(urlFavorito)
      .then((bookmark) => {
        const idFavorito = bookmark.id;
        const urlFavorito = bookmark.url;
        const newFavorito = {
          id: idFavorito,
          titulo: tituloFavorito,
          url: urlFavorito,
        };
        getFavoritos().then((extensaoFavoritos) => {
          extensaoFavoritos.unshift(newFavorito);
          salvarNovoLocalStorage(extensaoFavoritos);
        });
      })
      .catch(() => {
        console.error("Erro ao encontrar favorito");
      });
  }

  async function syncFavorito(idFavorito, timeFavorito) {
    // pega url e title atual
    const urlAtual = await getCurrentTabUrl();
    const titleAtual = await getCurrentTabTitle();
    // atualiza url do bookmark pelo idFavorito
    await atualizaBookmark(idFavorito, urlAtual, titleAtual);
    // atualiza url do favorito storage
    await atualizarFavorito(idFavorito, urlAtual, timeFavorito);
    // atualiza url do link do element card
    atualizarLinkCardElement(idFavorito, urlAtual);
    // sucesso!
  }

  function atualizaBookmark(idFavorito, urlFavorito, titleFavorito) {
    return new Promise((resolve, reject) => {
      chrome.bookmarks
        .update(idFavorito, { url: urlFavorito, title: titleFavorito })
        .then(() => {
          resolve();
        })
        .catch(() => {
          reject();
        });
    });
  }

  function atualizarFavorito(idFavorito, urlFavorito, timeFavorito) {
    return new Promise((resolve) => {
      getFavoritos().then((extensaoFavoritos) => {
        extensaoFavoritos.forEach((fav) => {
          if (fav.id == idFavorito) {
            fav.url = urlFavorito;
            fav.time = timeFavorito;
          }
        });
        salvarNovoLocalStorage(extensaoFavoritos, true);
        showSuccessOnUpdate(idFavorito);
        resolve();
      });
    });
  }

  function removerFavorito(idFavorito) {
    getFavoritos().then((extensaoFavoritos) => {
      const newExtensaoFavoritos = extensaoFavoritos.filter(
        (fav) => fav.id != idFavorito
      );
      salvarNovoLocalStorage(newExtensaoFavoritos);
    });
  }

  function salvarNovoLocalStorage(jsonLocalStorage, naoMontaListaFavorito) {
    chrome.storage.local
      .set({ "extensao-favoritos": jsonLocalStorage })
      .then(() => {
        if (!naoMontaListaFavorito) montaListaFavoritos();
      });
  }

  function convertJsonToString(json) {
    try {
      return JSON.stringify(json);
    } catch (e) {
      return json;
    }
  }

  function searchBookmarkByUrl(urlFavorito) {
    return new Promise(function (resolve, reject) {
      chrome.bookmarks.search(urlFavorito).then((results) => {
        if (results.length === 1) {
          const bookmark = results[0];
          resolve(bookmark);
        } else {
          reject();
        }
      });
    });
  }

  function atualizarLinkCardElement(idFavorito, urlFavorito) {
    const linkCardElement = document.querySelector(
      `#card-favorito-${idFavorito} a.link-ver-favorito`
    );
    linkCardElement.href = urlFavorito;
  }

  function showSuccessOnUpdate(idFavorito) {
    const messageFavoritoSpan = document.querySelector(
      `#card-favorito-${idFavorito} .message-favorito`
    );
    messageFavoritoSpan.classList.add("success");
    messageFavoritoSpan.innerHTML = "Sucesso ao atualizar!";
    console.log(messageFavoritoSpan);

    setTimeout(() => {
      messageFavoritoSpan.classList.remove("success");
      messageFavoritoSpan.innerHTML = "";
    }, 3000);
  }
});
