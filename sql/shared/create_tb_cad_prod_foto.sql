-- Fotos do produto usadas no cadastro e na contagem do balanço.
-- A API também cria e ajusta esta tabela na primeira gravação ou leitura.
-- Até 6 fotos por código, 3 MB cada (JPG, PNG, GIF ou WEBP).
-- A tabela antiga tinha uma foto só, com CODIGO como chave. A migração abaixo
-- troca essa chave por ID e mantém as fotos já gravadas.

IF OBJECT_ID(N'dbo.CAD_PROD_FOTO', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CAD_PROD_FOTO (
        ID             INT            IDENTITY(1,1) NOT NULL CONSTRAINT PK_CAD_PROD_FOTO PRIMARY KEY,
        CODIGO         NVARCHAR(100)  NOT NULL,
        NOME_ARQUIVO   NVARCHAR(255)  NOT NULL,
        MIME           NVARCHAR(80)   NOT NULL,
        CONTEUDO       VARBINARY(MAX) NOT NULL,
        TAMANHO        INT            NOT NULL,
        ATUALIZADO_EM  DATETIME       NOT NULL CONSTRAINT DF_CAD_PROD_FOTO_EM DEFAULT (GETDATE()),
        ATUALIZADO_POR NVARCHAR(100)  NULL,
        CONSTRAINT CK_CAD_PROD_FOTO_TAM CHECK (TAMANHO > 0 AND TAMANHO <= 3145728)
    );
END
GO

IF COL_LENGTH(N'dbo.CAD_PROD_FOTO', N'ID') IS NULL
BEGIN
    DECLARE @pk sysname;
    DECLARE @sql nvarchar(400);
    SELECT @pk = kc.name
    FROM sys.key_constraints kc
    WHERE kc.parent_object_id = OBJECT_ID(N'dbo.CAD_PROD_FOTO') AND kc.[type] = 'PK';
    IF @pk IS NOT NULL
    BEGIN
        SET @sql = N'ALTER TABLE dbo.CAD_PROD_FOTO DROP CONSTRAINT ' + QUOTENAME(@pk);
        EXEC sp_executesql @sql;
    END
    SET @sql = N'ALTER TABLE dbo.CAD_PROD_FOTO ADD ID INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CAD_PROD_FOTO PRIMARY KEY';
    EXEC sp_executesql @sql;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_CAD_PROD_FOTO_CODIGO' AND object_id = OBJECT_ID(N'dbo.CAD_PROD_FOTO')
)
    CREATE INDEX IX_CAD_PROD_FOTO_CODIGO ON dbo.CAD_PROD_FOTO (CODIGO);
GO
