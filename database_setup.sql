CREATE DATABASE ToQuizDB;
GO

USE ToQuizDB;
GO

-- Table: Users
CREATE TABLE Users (
    id NVARCHAR(50) PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    email NVARCHAR(200) NOT NULL UNIQUE,
    password NVARCHAR(255) NOT NULL,
    role NVARCHAR(20) DEFAULT 'user',
    plan_name NVARCHAR(20) NULL,
    expired_at DATETIME NULL,
    avatar NVARCHAR(MAX),
    banned BIT DEFAULT 0,
    ordersUsed INT DEFAULT 0,
    joinedAt DATETIME DEFAULT GETDATE(),
    sessionId NVARCHAR(100) NULL
);
GO

-- Table: Quizzes
CREATE TABLE Quizzes (
    id NVARCHAR(50) PRIMARY KEY,
    title NVARCHAR(255) NOT NULL,
    description NVARCHAR(MAX),
    image NVARCHAR(MAX),
    platform NVARCHAR(50) DEFAULT 'Quiz.com',
    category NVARCHAR(100) NOT NULL,
    difficulty NVARCHAR(50) DEFAULT 'Trung bình',
    questions INT DEFAULT 0,
    url NVARCHAR(MAX) NOT NULL,
    createdAt DATETIME DEFAULT GETDATE(),
    active BIT DEFAULT 1,
    visibility NVARCHAR(20) DEFAULT 'private'
);
GO

-- Table: Orders
CREATE TABLE Orders (
    id NVARCHAR(50) PRIMARY KEY,
    userId NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES Users(id),
    userName NVARCHAR(100),
    userAvatar NVARCHAR(MAX),
    quizTitle NVARCHAR(255),
    description NVARCHAR(MAX),
    status NVARCHAR(20) DEFAULT 'pending',
    resultLink NVARCHAR(MAX) NULL,
    adminNote NVARCHAR(MAX) NULL,
    createdAt DATETIME DEFAULT GETDATE(),
    updatedAt DATETIME DEFAULT GETDATE()
);
GO
